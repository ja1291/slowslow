import * as THREE from 'three';
import { toon } from '../parts.js';
import { DAILY_USE, eventOn } from './visitors.js';
import { play as sfx } from './sfx.js';
import { lifeStart } from './save.js';
import { snap, img } from './thumbs.js';
import { confirmBox } from './ui.js';
import { makeStray } from './explore.js';
import { FISH } from './fishing.js';
import { CROPS, SHOPS, MATERIALS, LALA_FOOD, seedName } from './furniture.js';
import { MRT_LINES, MRT_STATIONS, MRT_SIDE } from './mrt-data.js';
import { MRT_OPTS, MRT_THEMES, MRT_THEME_COST, buildEntrance, ENTRANCE_SOLIDS } from './mrt.js';

// 城市建設 (James 2026-12-05, 中期規劃書): building lots round the city that the player pays 小魚乾
// to have built. James: "出資建設也要讓玩家能自己挑選建築或是規劃風格" and "能用預覽圖或是縮圖供參考".
//
// - Each lot (預定地) has 2–3 versions to choose from, all the same price. Pay into it bit by bit;
//   once it's paid up the crew builds it, counted by day like the 三合院 rooms (a 2-day job ordered on
//   第 N 天 is done at 07:00 on 第 N+2 天). No overtime for city work: the wait is part of the pace.
// - One lot at a time under construction in each district; a paid-up lot waits its turn.
// - Each district has a street style (紅磚老街／綠蔭小鎮／現代簡約), picked free the first time; it sets
//   the paving, the little street lamps and the colours of every lot there. Changing it later costs
//   20% of what's been built in the district, takes 2 days and can be done once in 30 days.
// - A built lot can be changed to one of its other versions for half that version's price.
// - Before paying: a 3D thumbnail of every version and style, and 「在現場看看」 puts a see-through
//   one on the lot itself (or the whole district in another style) to walk round. Nothing is paid
//   until the player says so.
// - Done: the street changes, a plaque with 林慢慢's name, 高市長 +5 好感, an entry in the 圖鑑.
//
// First stage: the six lots of 本里 (round 金門街). Later stages add districts (三重, 士林, 蘆洲, 淡水).
//
// save.data.civic = {
//   lots: { id: { opt, paid, due, built, queued } },   // opt: the version being paid for
//   style: { home: { key, since, next: { key, due } } },
//   daily: { day, done: [lot ids used today] },
// }

// need: what opens a district (James 2026-12-05 中期規劃書: every new place is earned, not bought)
export const DISTRICTS = {
  home: { name: '本里', full: '本里（金門街一帶）' },
  banxin: { name: '板橋新莊', full: '板橋新莊', need: { built: ['home', 3] }, needText: '本里先蓋好 3 項' },
  // 三重: 高市長 ♥3, 150 recyclables picked up in all (or all of 本里 built), 3 built in 本里. The 疏洪道淨灘
  // task was dropped (James 2026-12-05 「三重開區條件 刪除疏洪道撿垃圾」); saves halfway through it just open.
  sanchong: { name: '三重', full: '三重（重陽路一帶）', need: { built: ['home', 3], hearts: ['gao', 3], recycled: 150 }, needText: '本里蓋好 3 項、高市長 ♥3、生涯撿過的街上小東西 150 件（或本里全部蓋好）', opened: '高市長傳訊息：三重的里長說歡迎你來，三重的建設預定地開放了！' },
};
// 士林: 上班滿 25 天 (or 3 縫合 missions; was 40), 2 thank-you letters (was 3) from former students, and the 外雙溪親水步道 paid for and
// built (that lot can be built before 士林 opens, once the rest is done: `opener`)
DISTRICTS.shilin = { name: '士林', full: '士林（士林夜市、芝山岩一帶）', need: { workdays: 25, letters: 2, lot: 'creek' }, needText: '上班滿 25 天（或完成 3 項縫合計畫）、收到 2 封學生的感謝信，再捐建「外雙溪親水步道」', opened: '學校請你到士林社區做心理健康宣導。士林的建設預定地開放了！' };
// 蘆洲: 拉拉 ♥5, 3 built in 三重, then 拉拉's wish: a bowl of 切仔麵 from 蘆洲 (the noodle shop sells
// that one bowl before 蘆洲 opens)
DISTRICTS.luzhou = { name: '蘆洲', full: '蘆洲（李宅古厝、蘆洲老街一帶）', need: { built: ['sanchong', 3], hearts: ['lala', 5], task: 'noodle' }, needText: '三重蓋好 3 項、拉拉 ♥5，再幫拉拉到蘆洲外帶一碗切仔麵', opened: '拉拉吃了切仔麵，說小時候的味道都回來了。蘆洲的里長聽說了，蘆洲的建設預定地開放了！' };
// 淡水: 10 kinds of fish in the 圖鑑, 3 built in 蘆洲, then the 淡水河濱步道橋 in three phases (it can be
// paid for before 淡水 opens: `opener`)
DISTRICTS.tamsui = { name: '淡水', full: '淡水（老街、紅毛城、漁人碼頭）', need: { fishkinds: 8, built: ['luzhou', 3], lot: 'bridge' }, needText: '釣過 8 種魚（或完成河濱自行車道三重→蘆洲段）、蘆洲蓋好 3 項，再分三期捐建「淡水河濱步道橋」', opened: '河濱步道橋通了！淡水的建設預定地開放了，去看夕陽吧。' };
// 大同、中山 (James 2026-12-05「大同中山 準備製作這兩區」, chose 「照這個做」): both 台北市.
// 大同: 3 built in 三重, the 縫合計畫「公車路網」 done, then the 台北橋河濱步道 (opener, by the river)
DISTRICTS.datong = { name: '大同', full: '大同（大稻埕、迪化街一帶）', need: { built: [['sanchong', 'zhongzheng'], 3], stitch: ['bus', 'zyBus'], lot: 'tpBridge' }, needText: '三重或中正蓋好 3 項、完成縫合計畫「公車路網」或「中永和公車路網」，再捐建「台北橋河濱步道」', opened: '台北橋河濱步道通了！走過橋就是大稻埕，大同的建設預定地開放了。' };
// 中山: 3 built in 大同, 上班 50 天 (or 4 縫合 missions), then the 花博花海廣場 (opener)
DISTRICTS.zhongshan = { name: '中山', full: '中山（中山北路、圓山、花博一帶）', need: { built: [['datong', 'daan'], 3], workdays: 50, workAlt: 4, lot: 'expo' }, needText: '大同或大安蓋好 3 項、上班滿 50 天（或完成 4 項縫合計畫），再捐建「花博花海廣場」', opened: '花博花海廣場開幕了！中山北路的樟樹好綠，中山的建設預定地開放了。' };
// 北投、萬華、永和、信義 (James 2026-12-05 picked set D「D好了」, before the shared world). Every gate
// counts builds (so later anyone's builds can count). 永和 (新北, cheapest) comes early: a new
// player's first district after 板橋新莊. 信義 (priciest) is the late-game goal, its opener in 3 phases.
DISTRICTS.yonghe = { name: '永和', full: '永和（永和豆漿、樂華夜市、四號公園）', need: { built: ['banxin', 3], hearts: ['lala', 4], lot: 'fuhe' }, needText: '板橋新莊蓋好 3 項、拉拉 ♥4，再捐建「福和河濱公園」', opened: '福和河濱公園開放了！過了橋就是永和，永和的建設預定地開放了，先去喝一碗豆漿吧。' };
DISTRICTS.wanhua = { name: '萬華', full: '萬華（龍山寺、剝皮寮、西門町）', need: { built: [['datong', 'zhongzheng'], 3], built2: ['yonghe', 3], lot: 'bopiliao' }, needText: '大同或中正蓋好 3 項、永和蓋好 3 項，再捐建「剝皮寮老街修繕」', opened: '剝皮寮的紅磚老街修好了！龍山寺的鐘響了一聲，萬華的建設預定地開放了。' };
DISTRICTS.beitou = { name: '北投', full: '北投（新北投溫泉、地熱谷、北投公園）', need: { built: [['shilin', 'zhongshan'], 3], built2: [['tamsui', 'daan'], 3], lot: 'hotspring' }, needText: '士林或中山蓋好 3 項、淡水或大安蓋好 3 項，再捐建「北投溫泉親水公園」', opened: '溫泉親水公園的水暖暖的！北投的建設預定地開放了，記得帶毛巾。' };
DISTRICTS.xinyi = { name: '信義', full: '信義（台北101、市政府、四四南村、象山）', need: { built: [['zhongshan', 'daan'], 3], built2: ['wanhua', 3], lot: 'skywalk' }, needText: '中山或大安蓋好 3 項、萬華蓋好 3 項，再分三期捐建「信義空中步道」', opened: '空中步道三期全部接起來了！從步道上看得到 101，信義的建設預定地開放了。' };
// 永和起始線 (James 2026-12-05「从永和起始地发展出去的，应该也有属于自己能够扩建的路线…永和应该要有自己的一条
// 发展线，然后再往中山大同那边靠拢」, approved「可以 開始製作」): 中和 → 新店 → 中正 → 大安. A player who
// starts in 永和 grows down this line, then joins 大同 / 中山 / 萬華 / 信義 / 北投, whose gates take either
// line ([a, b]: the better of the two districts counts). Anyone can open these four too.
DISTRICTS.zhonghe = { name: '中和', full: '中和（烘爐地、華新街一帶）', need: { built: ['yonghe', 3], hearts: ['lala', 3], lot: 'hongludi' }, needText: '永和蓋好 3 項、拉拉 ♥3，再捐建「烘爐地登山口」', opened: '烘爐地的登山口修好了！土地公廟上的燈籠亮起來，中和的建設預定地開放了。' };
DISTRICTS.xindian = { name: '新店', full: '新店（碧潭、新店老街一帶）', need: { built: ['zhonghe', 3], recycled: 150, recycledAlt: 'yonghe', lot: 'bitan' }, needText: '中和蓋好 3 項、生涯撿過的街上小東西 150 件（或永和全部蓋好），再捐建「碧潭吊橋步道」', opened: '碧潭吊橋步道通了！潭水綠綠的，新店的建設預定地開放了。' };
DISTRICTS.zhongzheng = { name: '中正', full: '中正（公館、中正紀念堂、牯嶺街）', need: { built: ['xindian', 3], workdays: 25, lot: 'gongguan' }, needText: '新店蓋好 3 項、上班滿 25 天（或完成 3 項縫合計畫），再捐建「公館水岸廣場」', opened: '公館水岸廣場開放了！從新店溪邊一路走到公館，中正的建設預定地開放了。' };
DISTRICTS.daan = { name: '大安', full: '大安（大安森林公園、永康街、師大）', need: { built: ['zhongzheng', 3], fishkinds: 8, lot: 'forest' }, needText: '中正蓋好 3 項、釣過 8 種魚（或完成一段河濱自行車道），再捐建「大安森林公園入口」', opened: '大安森林公園的新入口打開了！鷺鷥站在池邊，大安的建設預定地開放了。' };
// 永和線的支線 (James 2026-12-05, asked「永和線目前共享世界已經有區域是給老玩家使用了 未來有什麼方法可以提升
// 永和線的區域擴展」, picked「加永和線的新區」): 景美 → 木柵 → 深坑, a branch beside 中和 → 新店 → 中正 for when
// those are taken by the other player. The same steps as the main line, and they join it again: 中正 takes
// 新店 or 景美, 信義 takes 中山, 大安 or 木柵.
DISTRICTS.jingmei = { name: '景美', full: '景美（景美夜市、景美溪、仙跡岩）', need: { built: ['yonghe', 3], hearts: ['lala', 3], lot: 'jmRiver' }, needText: '永和蓋好 3 項、拉拉 ♥3，再捐建「景美溪河濱步道」', opened: '景美溪河濱步道通了！白鷺鷥在溪邊散步，景美的建設預定地開放了。' };
DISTRICTS.muzha = { name: '木柵', full: '木柵（動物園、政大、木柵市場）', need: { built: ['jingmei', 3], recycled: 150, recycledAlt: 'yonghe', lot: 'zoo' }, needText: '景美蓋好 3 項、生涯撿過的街上小東西 150 件（或永和全部蓋好），再捐建「動物園前廣場」', opened: '動物園前廣場開放了！貓纜一台一台往山上爬，木柵的建設預定地開放了。' };
DISTRICTS.shenkeng = { name: '深坑', full: '深坑（深坑老街、永安居、景美溪上游）', need: { built: ['muzha', 3], workdays: 25, lot: 'skOld' }, needText: '木柵蓋好 3 項、上班滿 25 天（或完成 3 項縫合計畫），再捐建「深坑老街牌樓」', opened: '深坑老街的牌樓立起來了！整條街都是豆腐香，深坑的建設預定地開放了。' };
DISTRICTS.zhongzheng.need.built = [['xindian', 'jingmei'], 3];
DISTRICTS.zhongzheng.needText = DISTRICTS.zhongzheng.needText.replace('新店蓋好', '新店或景美蓋好');
DISTRICTS.xinyi.need.built = [['zhongshan', 'daan', 'muzha'], 3];
DISTRICTS.xinyi.needText = DISTRICTS.xinyi.needText.replace('中山或大安蓋好', '中山、大安或木柵蓋好');
// (the 城市建設 tabs in this order: the 永和 line right after 永和)
for (const k of ['wanhua', 'beitou', 'xinyi']) { const v = DISTRICTS[k]; delete DISTRICTS[k]; DISTRICTS[k] = v; }
// the one-off things a district asks for (task in DISTRICTS.need). who: who asks (by phone, once
// everything else is done); pile tasks: rubbish to pick up at a secret place (where); fetch tasks:
// something to collect at a district shop (fixture) before that shop has opened
export const TASKS = {
  cleanup: { name: '疏洪道淨灘', where: 'riverSanchong', piles: 5, text: '到三重疏洪道河堤把垃圾撿乾淨', who: 'gao', mark: '淨灘：疏洪道淨灘',
    ask: '三重的疏洪道河岸好髒，週末要不要跟市長一起去淨灘？到三重疏洪道河堤，把垃圾撿一撿就好。', hint: '高市長傳訊息：要不要一起去三重疏洪道河堤淨灘？（地圖上有標）' },
  noodle: { name: '外帶切仔麵', fixture: 'luzhouStall', food: 'qieZaiMian', text: '幫拉拉到蘆洲切仔麵外帶一碗切仔麵', who: 'lala', mark: '拉拉的心願：蘆洲切仔麵',
    ask: '小咪～我好想吃蘆洲的切仔麵喔，小時候阿公常常帶我去吃。你可以幫我外帶一碗嗎？', hint: '拉拉傳訊息：想吃蘆洲的切仔麵。（地圖上有標）' },
};

export const STREET_STYLES = {
  brick: { name: '紅磚老街', desc: '紅磚人行道、鑄鐵路燈，像老街一樣。', pave: '#b7735c', line: '#9a5a45', post: '#2f2b2c', head: '#fff1c9', trim: '#7a3f2f', wood: '#8a5a3a' },
  green: { name: '綠蔭小鎮', desc: '草地和木頭路燈，到處都是綠色。', pave: '#a9c487', line: '#8aa86a', post: '#7a5a3e', head: '#fff6dc', trim: '#4f7a3e', wood: '#a0764a' },
  modern: { name: '現代簡約', desc: '灰白鋪面、細長的 LED 燈，乾淨俐落。', pave: '#d3d4d0', line: '#b9bab5', post: '#8a9096', head: '#f4f8ff', trim: '#5a6068', wood: '#c9c3b6' },
};

// the shops that can move into an empty storefront (each weekly update adds to this list)
export const SHOP_POOL = {
  civicBakery: { name: '慢慢麵包坊', color: '#d9893a', desc: '菠蘿麵包、奶酥厚片、紅豆麵包。' },
  civicCafe: { name: '轉角咖啡', color: '#5a3f2f', desc: '拿鐵、美式咖啡、鬆餅。' },
  civicSweets: { name: '貓掌甜點', color: '#e58fa6', desc: '雞蛋布丁、草莓蛋糕、貓掌餅乾。' },
  // 從三種加到六種 (James 2026-12-06「增加城市建設的商店選項」「從三個擴增到六種」)
  civicDouhua: { name: '慢慢豆花', color: '#c9a06a', desc: '花生豆花、芋圓仙草、紅豆剉冰。' },
  civicEggcake: { name: '貓咪雞蛋糕', color: '#e8b040', desc: '貓咪造型雞蛋糕、奶油車輪餅、巧克力車輪餅。' },
  civicJuice: { name: '鮮果汁吧', color: '#5aa84a', desc: '木瓜牛奶、西瓜汁、芭樂切盤。' },
};

const LAMP_OPTS = {
  gas: { name: '復古煤氣燈', desc: '黑色鑄鐵燈柱，玻璃燈箱，像老電影裡的街角。' },
  warm: { name: '暖黃 LED 路燈', desc: '細長的彎頸路燈，暖黃色的光。' },
  ear: { name: '貓耳造型燈', desc: '圓圓的燈罩上有兩個貓耳朵，晚上看像一排貓頭。' },
};
// the unique shops of a district: there from the start, open once the district is (lot: city.js)
export const FIXTURES = [
  { id: 'sanStall', lot: 'sanStall', district: 'sanchong', shop: 'sanStall', name: '三重古早味', color: '#b8473a', w: 12, d: 9 },
  { id: 'sanWholesale', lot: 'sanWholesale', district: 'sanchong', shop: 'sanWholesale', name: '三重建材批發行', color: '#6b5a3a', w: 14, d: 12 },
  { id: 'shilinStall', lot: 'shilinStall', district: 'shilin', shop: 'shilinStall', name: '士林夜市小吃', color: '#d0402a', w: 12, d: 9 },
  { id: 'flowerMarket', lot: 'flowerMarket', district: 'shilin', shop: 'flowerMarket', name: '士林花市', color: '#4f8a3a', w: 14, d: 12 },
  { id: 'luzhouStall', lot: 'luzhouStall', district: 'luzhou', shop: 'luzhouStall', name: '蘆洲切仔麵', color: '#b8473a', w: 12, d: 9 },
  { id: 'tamsuiStall', lot: 'tamsuiStall', district: 'tamsui', shop: 'tamsuiStall', name: '淡水老街小吃', color: '#c8602a', w: 12, d: 9 },
  { id: 'antiqueShop', lot: 'antiqueShop', district: 'tamsui', shop: 'antiqueShop', name: '老街古董店', color: '#5a3a28', w: 14, d: 12 },
  { id: 'heritageShop', lot: 'heritageShop', district: 'luzhou', shop: 'heritageShop', name: '古厝家具行', color: '#7a2e22', w: 14, d: 12 },
  { id: 'datongStall', lot: 'datongStall', district: 'datong', shop: 'datongStall', name: '永樂市場小吃', color: '#a8452e', w: 12, d: 9 },
  { id: 'zhongshanStall', lot: 'zhongshanStall', district: 'zhongshan', shop: 'zhongshanStall', name: '晴光市場小吃', color: '#d07a2a', w: 12, d: 9 },
  // 北投、萬華、永和、信義 (James 2026-12-05)
  { id: 'yongheStall', lot: 'yongheStall', district: 'yonghe', shop: 'yongheStall', name: '永和豆漿老店', color: '#e0a030', w: 12, d: 9 },
  { id: 'wanhuaStall', lot: 'wanhuaStall', district: 'wanhua', shop: 'wanhuaStall', name: '華西街小吃', color: '#b83a2a', w: 12, d: 9 },
  { id: 'beitouStall', lot: 'beitouStall', district: 'beitou', shop: 'beitouStall', name: '北投市場小吃', color: '#6a8a5a', w: 12, d: 9 },
  { id: 'xinyiStall', lot: 'xinyiStall', district: 'xinyi', shop: 'xinyiStall', name: '信義美食街', color: '#3a5a8a', w: 12, d: 9 },
  // 永和起始線 (James 2026-12-05)
  { id: 'zhongheStall', lot: 'zhongheStall', district: 'zhonghe', shop: 'zhongheStall', name: '華新街南洋小吃', color: '#d8a020', w: 12, d: 9 },
  { id: 'xindianStall', lot: 'xindianStall', district: 'xindian', shop: 'xindianStall', name: '碧潭河岸小吃', color: '#2f6a8a', w: 12, d: 9 },
  { id: 'zhongzhengStall', lot: 'zhongzhengStall', district: 'zhongzheng', shop: 'zhongzhengStall', name: '南門市場小吃', color: '#a8452e', w: 12, d: 9 },
  { id: 'daanStall', lot: 'daanStall', district: 'daan', shop: 'daanStall', name: '師大巷口小吃', color: '#5a4a8a', w: 12, d: 9 },
  // 永和線的支線 (James 2026-12-05)
  { id: 'jingmeiStall', lot: 'jingmeiStall', district: 'jingmei', shop: 'jingmeiStall', name: '景美夜市小吃', color: '#c8502a', w: 12, d: 9 },
  { id: 'muzhaStall', lot: 'muzhaStall', district: 'muzha', shop: 'muzhaStall', name: '木柵市場小吃', color: '#4a7a3a', w: 12, d: 9 },
  { id: 'shenkengStall', lot: 'shenkengStall', district: 'shenkeng', shop: 'shenkengStall', name: '深坑豆腐老店', color: '#8a6a3a', w: 12, d: 9 },
];

export const LOTS = [
  {
    id: 'lamp', lot: 'civicLamp', district: 'home', name: '巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'cats', lot: 'civicCats', district: 'home', name: '街貓之家', fish: 100, days: 1, w: 12, d: 10,
    effect: '附近的街貓會來這裡。每天看看牠們，心情 +10。',
    opts: {
      station: { name: '餵食站棚子', desc: '有屋頂的餵食站，貓咪吃飽常常叼東西回來（每天可能撿到回收物）。' },
      house: { name: '貓屋＋貓抓柱', desc: '三間小木屋給街貓睡，摸一摸心情加更多（+20）。' },
      plaza: { name: '貓咪小廣場', desc: '草地、跳台和隧道，貓咪玩成一團（心情 +10、精神 +10）。' },
    },
  },
  {
    id: 'bus', lot: 'civicBus', district: 'home', name: '公車亭', fish: 150, days: 1, w: 12, d: 7,
    effect: '可以坐著休息；在公車亭叫車不用等，車子直接開到旁邊。',
    opts: {
      wood: { name: '木頭涼亭', desc: '斜屋頂的木頭候車亭，很有味道。' },
      glass: { name: '玻璃候車亭', desc: '透明的玻璃和鋼架，乾淨明亮。' },
      mural: { name: '彩繪候車亭', desc: '後牆畫滿了貓和花，等車也不無聊。' },
    },
  },
  {
    id: 'play', lot: 'civicPlay', district: 'home', name: '小公園遊具', fish: 200, days: 2, w: 18, d: 16,
    effect: '每天玩一次，心情 +15。',
    opts: {
      slide: { name: '溜滑梯城堡', desc: '有尖塔的小城堡，從塔上溜下來。' },
      swing: { name: '盪鞦韆區', desc: '兩座鞦韆和一個沙坑。' },
      tower: { name: '貓跳台遊樂場', desc: '超大的貓跳台，一層一層跳上去。' },
    },
  },
  {
    id: 'garden', lot: 'civicGarden', district: 'home', name: '社區菜園', fish: 250, days: 2, w: 18, d: 14,
    effect: '每天可以去領一份。',
    opts: {
      beds: { name: '一般菜畦', desc: '四塊整整齊齊的菜畦。每天領 2 包蔬菜種子。' },
      herb: { name: '香草花園', desc: '圓形花圃種滿香草。每天領九層塔、青蔥各 1。' },
      greenhouse: { name: '小溫室', desc: '玻璃溫室裡什麼都長得好。每天領 1 樣水果（草莓、番茄或西瓜）。' },
    },
  },
  {
    id: 'shop', lot: 'civicShop', district: 'home', name: '空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 板橋新莊 (second stage) ----
  {
    id: 'river', place: 'riverHome', district: 'banxin', name: '浮洲河濱步道', fish: 600, days: 3, w: 14, d: 8,
    effect: '河邊多一個好去處。',
    opts: {
      deck: { name: '木棧道＋釣魚平台', desc: '沿著河的木棧道，盡頭有釣魚平台（多一個釣點，釣大漢溪的魚）。' },
      bike: { name: '自行車道＋休息站', desc: '紅色的自行車道和有屋頂的休息站，坐一下精神 +15（每天一次）。' },
      flowers: { name: '野花草坡', desc: '一整片野花，坐著看河心情 +15，每天還能摘一包花種子。' },
    },
  },
  {
    id: 'center', lot: 'civicCenter', district: 'banxin', name: '社區活動中心', fish: 900, days: 4, w: 20, d: 16,
    effect: '每天去一次；節日當天還有社區摸彩。',
    opts: {
      plaza: { name: '廟埕廣場', desc: '有戲台和大樹的廣場，阿伯在下棋。每天去心情 +12。' },
      hall: { name: '現代活動中心', desc: '兩層樓的活動中心，每天有社區課程（心情 +10，常常拿到 2 片木板）。' },
      library: { name: '圖書館分館', desc: '安靜的小圖書館，每天借書來看心情 +15、精神 +5。' },
    },
  },
  {
    id: 'shop2', lot: 'civicShop2', kind: 'shop', district: 'banxin', name: '新莊空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 三重 (third stage) ----
  {
    id: 'sanPark', lot: 'civicSanPark', district: 'sanchong', name: '疏洪道河濱公園', fish: 700, days: 3, w: 20, d: 16,
    effect: '每天去一次。',
    opts: {
      court: { name: '籃球場', desc: '紅綠色的籃球場，每天去投籃心情 +15（精神 −5）。' },
      picnic: { name: '草坪野餐區', desc: '大樹下的野餐桌，坐著吃東西：飽足 +20、心情 +10。' },
      dogs: { name: '狗狗公園', desc: '有圍欄的狗狗公園，三重的街犬都在這裡玩。每天去心情 +15，狗狗常叼樹枝給你。' },
    },
  },
  {
    id: 'temple', lot: 'civicTemple', district: 'sanchong', name: '老廟埕修繕', fish: 400, days: 2, w: 16, d: 14,
    effect: '可以坐、可以拜拜、可以聽戲。',
    opts: {
      paint: { name: '重漆廟埕', desc: '紅柱子重新上漆、石獅子洗乾淨。每天拜拜心情 +10，有時候會求到好籤（小魚乾）。' },
      pavilion: { name: '涼亭石椅', desc: '廟埕旁加一座涼亭和石椅，每天坐一下精神 +12。' },
      stage: { name: '小戲台', desc: '廟埕前的小戲台，每天聽一齣布袋戲心情 +15；節日當天加演。' },
    },
  },
  {
    id: 'lamp3', lot: 'civicLamp3', kind: 'lamp', district: 'sanchong', name: '三重巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop3', lot: 'civicShop3', kind: 'shop', district: 'sanchong', name: '三重空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 士林 (fourth stage) ----
  {
    id: 'creek', place: 'riverSCU', district: 'shilin', opener: true, name: '外雙溪親水步道', fish: 500, days: 2, w: 14, d: 8,
    effect: '溪邊多一條步道；蓋好之後士林就開放了。',
    opts: {
      steps: { name: '石階步道', desc: '一階一階走到溪邊，每天走一趟精神 +12。' },
      boardwalk: { name: '木棧道', desc: '沿著溪的木棧道，坐在盡頭泡腳心情 +15。' },
      rock: { name: '溪邊大石平台', desc: '把大石頭整理成平台，躺著曬太陽心情 +10、精神 +10。' },
    },
  },
  {
    id: 'garden2', lot: 'civicGarden2', district: 'shilin', name: '士林社區花園', fish: 250, days: 2, w: 18, d: 14,
    effect: '每天可以去領一份。',
    opts: {
      roses: { name: '玫瑰花圃', desc: '一整排玫瑰。每天領 1 包玫瑰種子。' },
      coop: { name: '蔬菜共耕', desc: '鄰居一起種的菜園，每天分你 2 樣蔬菜。' },
      butterfly: { name: '蝴蝶花園', desc: '種滿蜜源植物，蝴蝶飛來飛去。每天去心情 +15，常撿到花種子。' },
    },
  },
  {
    id: 'shop4', lot: 'civicShop4', kind: 'shop', district: 'shilin', name: '士林空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 蘆洲 (fifth stage) ----
  {
    id: 'ferry', place: 'riverLuzhou', district: 'luzhou', name: '蘆洲河濱廣場', fish: 600, days: 3, w: 14, d: 8,
    effect: '河邊多一個好去處。',
    opts: {
      dock: { name: '渡口廣場', desc: '照老渡船頭蓋的小廣場，有一艘不開的舊渡船。每天坐著看夕陽心情 +15。' },
      kite: { name: '放風箏草坡', desc: '一片斜斜的草坡，風很大。每天放一次風箏心情 +15、精神 +5。' },
      steps: { name: '親水階梯', desc: '一階一階走到水邊，坐在最下面一階可以釣魚（鱸魚、黃鰭鯛）。' },
    },
  },
  {
    id: 'heritage', lot: 'civicHeritage', district: 'luzhou', name: '古厝修繕', fish: 700, days: 3, w: 20, d: 16,
    effect: '整修古厝旁的老屋，每天去一次。',
    opts: {
      teahouse: { name: '老茶館', desc: '紅磚老屋改成的茶館，每天喝一杯老人茶：精神 +15、心情 +5。' },
      museum: { name: '文物展示館', desc: '展出老照片、農具和渡船的模型。每天看展心情 +12，常常想起一些事情（心情再 +5）。' },
      inn: { name: '古厝民宿', desc: '一間有紅眠床的民宿，每天可以來睡個午覺：精神 +25。' },
    },
  },
  {
    id: 'shop5', lot: 'civicShop5', kind: 'shop', district: 'luzhou', name: '蘆洲空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 淡水 (sixth stage) ----
  {
    id: 'bridge', place: 'riverTamsui', district: 'tamsui', opener: true, name: '淡水河濱步道橋', fish: 2800, days: 12, w: 14, d: 8,
    phases: [{ fish: 700, days: 3 }, { fish: 900, days: 4 }, { fish: 1200, days: 5 }],
    effect: '河邊多一座步道橋；三期都蓋好淡水就開放。',
    opts: {
      wood: { name: '木造步道橋', desc: '原木色的步道橋，走起來咚咚響。每天走一趟精神 +12。' },
      arch: { name: '白色拱橋', desc: '白色的拱形步道橋，晚上會亮燈。每天走一趟心情 +15。' },
      sunset: { name: '夕陽觀景橋', desc: '橋中間有一個觀景台，傍晚去看夕陽心情 +25（白天 +10）。' },
    },
  },
  {
    id: 'wharf', lot: 'civicWharf', district: 'tamsui', name: '漁人碼頭木棧道', fish: 800, days: 3, w: 18, d: 12,
    effect: '碼頭邊多一個好去處。',
    opts: {
      fishing: { name: '木棧道＋釣魚平台', desc: '海風吹過來的木棧道，盡頭可以釣魚（花跳、黑鯛、沙蝦）。' },
      cafe: { name: '碼頭咖啡座', desc: '撐著陽傘的咖啡座，每天坐一下：飽足 +15、心情 +15。' },
      music: { name: '街頭表演舞台', desc: '小小的舞台，每天都有人表演。去聽心情 +18，有時候會拿到小禮物。' },
    },
  },
  {
    id: 'shop6', lot: 'civicShop6', kind: 'shop', district: 'tamsui', name: '淡水空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 大同 (James 2026-12-05) ----
  {
    id: 'tpBridge', lot: 'civicTpBridge', district: 'datong', opener: true, name: '台北橋河濱步道', fish: 600, days: 3, w: 14, d: 8,
    effect: '從三重走過台北橋就接上大稻埕的河濱；蓋好之後大同就開放了。',
    opts: {
      deck: { name: '木棧步道', desc: '沿著河堤的木棧道，看得到台北橋上的機車瀑布。每天走一趟精神 +12。' },
      glow: { name: '夜光步道', desc: '地上嵌著小燈的步道，晚上像一條銀河。每天走一趟心情 +15（晚上 +20）。' },
      bench: { name: '看橋長椅', desc: '面對台北橋的一排長椅，坐著發呆精神 +10、心情 +5。' },
    },
  },
  {
    id: 'dock', lot: 'civicDock', district: 'datong', name: '大稻埕碼頭', fish: 800, days: 3, w: 18, d: 12,
    effect: '碼頭邊多一個好去處。',
    opts: {
      market: { name: '貨櫃市集', desc: '彩色貨櫃改成的小店，每天去逛：飽足 +15、心情 +10，常有試吃。' },
      sunset: { name: '夕陽階梯', desc: '一階一階的大階梯面對淡水河，傍晚去看夕陽心情 +25（白天 +10）。' },
      fishing: { name: '釣魚平台', desc: '碼頭邊的木平台，可以釣魚（豆仔魚、烏魚、鰕虎）。' },
    },
  },
  {
    id: 'dihua', lot: 'civicDihua', district: 'datong', name: '迪化街老屋修繕', fish: 700, days: 3, w: 20, d: 16,
    effect: '整修迪化街的老洋樓，每天去一次。',
    opts: {
      goods: { name: '南北貨行', desc: '堆滿香菇、干貝、烏魚子的老店，每天逛一圈：老闆常塞試吃，飽足 +15，有時候送幾條小魚乾。' },
      tea: { name: '老茶行', desc: '焙茶的香味飄滿整條街，每天喝一杯：精神 +15、心情 +5。' },
      cloth: { name: '老布莊', desc: '一捆一捆的花布，阿姨會剪零碎布給你。每天去心情 +12，常拿到毛線球。' },
    },
  },
  {
    id: 'lamp7', lot: 'civicLamp7', kind: 'lamp', district: 'datong', name: '大同巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop7', lot: 'civicShop7', kind: 'shop', district: 'datong', name: '大同空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 中山 (James 2026-12-05) ----
  {
    id: 'expo', lot: 'civicExpo', district: 'zhongshan', opener: true, name: '花博花海廣場', fish: 900, days: 4, w: 20, d: 16,
    effect: '花博公園旁邊的大廣場；蓋好之後中山就開放了。',
    opts: {
      sea: { name: '花海', desc: '一整片花海，每天去走走心情 +15，常撿到花種子。' },
      maze: { name: '花牆迷宮', desc: '用花牆圍成的小迷宮，每天走出來一次心情 +18。' },
      glass: { name: '玻璃溫室', desc: '玻璃屋裡種著熱帶植物，暖暖的。每天坐一下精神 +10、心情 +10。' },
    },
  },
  {
    id: 'blvd', lot: 'civicBlvd', district: 'zhongshan', name: '中山北路林蔭步道', fish: 500, days: 2, w: 18, d: 10,
    effect: '中山北路的樟樹下多一段好走的路。',
    opts: {
      camphor: { name: '樟樹步道', desc: '老樟樹下的石板步道，每天走一趟精神 +12。' },
      cafe: { name: '咖啡街', desc: '樹下一排咖啡座，每天坐一下：飽足 +15、心情 +10。' },
      arcade: { name: '騎樓整修', desc: '把騎樓整平、掛上燈籠，下雨也能散步。每天走一趟心情 +12。' },
    },
  },
  {
    id: 'yuanshan', lot: 'civicYuanshan', district: 'zhongshan', name: '圓山老站修繕', fish: 700, days: 3, w: 20, d: 14,
    effect: '整修圓山的老車站，每天去一次。',
    opts: {
      platform: { name: '月台咖啡', desc: '舊月台改成的咖啡館，坐在月台邊喝一杯：飽足 +15、精神 +10。' },
      rail: { name: '鐵道展示館', desc: '老火車頭和車票的展示館，每天看展心情 +17。' },
      fair: { name: '假日市集', desc: '老站前的小市集，每天逛一圈心情 +12，有時候帶回一個小東西。' },
    },
  },
  {
    id: 'artpark', lot: 'civicArtPark', district: 'zhongshan', name: '美術公園', fish: 600, days: 3, w: 20, d: 16,
    effect: '美術館旁邊的公園，每天去一次。',
    opts: {
      sculpture: { name: '雕塑草地', desc: '草地上擺著大大的雕塑，有一隻很像小咪。每天去心情 +15。' },
      sketch: { name: '寫生廣場', desc: '畫架排成一排，每天畫一張：心情 +12，畫得好會有人用小魚乾買。' },
      stage: { name: '戶外音樂台', desc: '草坡前的音樂台，每天聽一段：心情 +18。' },
    },
  },
  {
    id: 'shop8', lot: 'civicShop8', kind: 'shop', district: 'zhongshan', name: '中山空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },  // ---- 永和 (James 2026-12-05「D好了」) ----
  {
    id: 'fuhe', lot: 'civicFuhe', district: 'yonghe', opener: true, name: '福和河濱公園', fish: 600, days: 3, w: 20, d: 16,
    effect: '新店溪邊的河濱公園；蓋好之後永和就開放了。',
    opts: {
      bike: { name: '河濱單車道', desc: '沿著新店溪的紅色單車道，每天騎一圈精神 +12。' },
      picnic: { name: '草地野餐區', desc: '大草地鋪上野餐墊，每天坐一下：飽足 +10、心情 +10。' },
      night: { name: '夜景看台', desc: '面對台北的木看台，晚上看對岸的燈心情 +20（白天 +8）。' },
    },
  },
  {
    id: 'park4', lot: 'civicPark4', district: 'yonghe', name: '四號公園整修', fish: 500, days: 2, w: 20, d: 16,
    effect: '永和人最愛的四號公園，每天去一次。',
    opts: {
      library: { name: '圖書館草坪', desc: '圖書館前的草坪和書櫃，每天看一本書：精神 +10、心情 +8。' },
      skate: { name: '溜冰場', desc: '圓形溜冰場，小朋友一圈一圈滑。每天去溜心情 +15。' },
      kids: { name: '兒童遊戲場', desc: '溜滑梯、沙坑和攀爬網，每天玩一下心情 +15。' },
    },
  },
  {
    id: 'lehua', lot: 'civicLehua', district: 'yonghe', name: '樂華夜市牌樓', fish: 600, days: 3, w: 18, d: 12,
    effect: '夜市入口更熱鬧，晚上去逛一圈。',
    opts: {
      neon: { name: '霓虹牌樓', desc: '閃閃發亮的夜市牌樓，晚上去心情 +18。' },
      lantern: { name: '燈籠美食街', desc: '一排紅燈籠下的小吃攤，每天逛：飽足 +15、心情 +8。' },
      seats: { name: '夜市座位區', desc: '有遮雨棚的座位區，坐下來吃東西：飽足 +10、精神 +10。' },
    },
  },
  {
    id: 'lamp9', lot: 'civicLamp9', kind: 'lamp', district: 'yonghe', name: '永和巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop9', lot: 'civicShop9', kind: 'shop', district: 'yonghe', name: '永和空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 萬華 ----
  {
    id: 'bopiliao', lot: 'civicBopiliao', district: 'wanhua', opener: true, name: '剝皮寮老街修繕', fish: 700, days: 3, w: 20, d: 14,
    effect: '整修剝皮寮的紅磚老街；蓋好之後萬華就開放了。',
    opts: {
      brick: { name: '紅磚老街', desc: '紅磚拱廊一路排下去，每天走一趟精神 +12、心情 +5。' },
      books: { name: '老書店', desc: '堆滿舊書和老雜誌的書店，每天翻一本心情 +15。' },
      candy: { name: '古早味柑仔店', desc: '彈珠汽水、麥芽糖、抽抽樂，每天去：飽足 +8、心情 +12。' },
    },
  },
  {
    id: 'longshan', lot: 'civicLongshan', district: 'wanhua', name: '龍山寺前廣場', fish: 800, days: 3, w: 20, d: 16,
    effect: '龍山寺前面的廣場，每天去一次。',
    opts: {
      pond: { name: '水池瀑布', desc: '廣場邊的小瀑布和錦鯉池，每天看一下精神 +12、心情 +8。' },
      lantern: { name: '燈籠步道', desc: '一整排紅燈籠的步道，晚上走心情 +20（白天 +10）。' },
      stage: { name: '廟口戲台', desc: '週末有歌仔戲和布袋戲，每天看一段心情 +16。' },
    },
  },
  {
    id: 'ximen', lot: 'civicXimen', district: 'wanhua', name: '西門町徒步區', fish: 600, days: 2, w: 18, d: 12,
    effect: '西門町多一塊熱鬧的地方。',
    opts: {
      busker: { name: '街頭藝人廣場', desc: '每天都有人表演，看一段心情 +16。' },
      poster: { name: '電影看板牆', desc: '手繪電影看板的牆，每天在前面拍照心情 +12。' },
      zebra: { name: '彩色斑馬線', desc: '彩虹斑馬線和街頭塗鴉，每天走過去心情 +10、精神 +5。' },
    },
  },
  {
    id: 'lamp10', lot: 'civicLamp10', kind: 'lamp', district: 'wanhua', name: '萬華巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop10', lot: 'civicShop10', kind: 'shop', district: 'wanhua', name: '萬華空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 北投 ----
  {
    id: 'hotspring', lot: 'civicHotspring', district: 'beitou', opener: true, name: '北投溫泉親水公園', fish: 800, days: 3, w: 20, d: 16,
    effect: '溫泉溪邊的親水公園；蓋好之後北投就開放了。',
    opts: {
      footbath: { name: '泡腳池', desc: '引溫泉水的石砌泡腳池，每天泡一下：精神 +25。' },
      egg: { name: '溫泉蛋小舖', desc: '把蛋放進溫泉裡煮，每天吃一顆：飽足 +12、心情 +8。' },
      maple: { name: '賞楓木棧道', desc: '溪邊的木棧道，秋天楓葉紅了。每天走一趟心情 +15。' },
    },
  },
  {
    id: 'bathhouse', lot: 'civicBathhouse', district: 'beitou', name: '溫泉老湯屋修繕', fish: 700, days: 3, w: 20, d: 14,
    effect: '整修北投的日式老湯屋，每天去一次。',
    opts: {
      wood: { name: '日式木造湯屋', desc: '木頭香的大浴池，每天泡一下：精神 +20、心情 +8。' },
      museum: { name: '溫泉文物室', desc: '老木桶、舊海報和北投石，每天看展心情 +16。' },
      tea: { name: '湯屋茶室', desc: '榻榻米上喝一杯茶，每天坐一下：精神 +12、心情 +8。' },
    },
  },
  {
    id: 'beitouPark', lot: 'civicBeitouPark', district: 'beitou', name: '北投公園整修', fish: 500, days: 2, w: 20, d: 16,
    effect: '溫泉路邊的老公園，每天去一次。',
    opts: {
      pavilion: { name: '涼亭步道', desc: '大樹下的涼亭和石板步道，每天散步精神 +12。' },
      reading: { name: '樹下閱讀角', desc: '圖書館旁邊的閱讀椅，每天看一本書心情 +14。' },
      creek: { name: '親水溪溝', desc: '暖暖的溪水，可以把腳伸進去。每天玩一下心情 +15。' },
    },
  },
  {
    id: 'lamp11', lot: 'civicLamp11', kind: 'lamp', district: 'beitou', name: '北投巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop11', lot: 'civicShop11', kind: 'shop', district: 'beitou', name: '北投空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 信義 (the late-game goal: its opener in 3 phases) ----
  {
    id: 'skywalk', lot: 'civicSkywalk', district: 'xinyi', opener: true, name: '信義空中步道', fish: 3600, days: 12, w: 18, d: 10,
    phases: [{ fish: 900, days: 3 }, { fish: 1200, days: 4 }, { fish: 1500, days: 5 }],
    effect: '連接捷運站和百貨的空中步道；三期都蓋好信義就開放。',
    opts: {
      glass: { name: '玻璃步道', desc: '透明護欄的空中步道，看得到 101。每天走一趟心情 +15。' },
      green: { name: '綠意步道', desc: '種滿植物的空中步道，像走在樹梢上。每天走一趟精神 +15。' },
      light: { name: '燈光步道', desc: '晚上會變色的燈光步道，晚上走心情 +22（白天 +10）。' },
    },
  },
  {
    id: 'elephant', lot: 'civicElephant', district: 'xinyi', name: '象山步道口', fish: 700, days: 3, w: 18, d: 12,
    effect: '象山登山口，每天爬一段。',
    opts: {
      stairs: { name: '木棧階梯', desc: '好走的木頭階梯，每天爬一段：精神 +18。' },
      deck: { name: '觀景平台', desc: '看得到 101 和整個台北的平台，每天去心情 +18。' },
      photo: { name: '攝影台', desc: '大家架腳架拍 101 的地方，每天拍一張心情 +15，拍得好會被買走。' },
    },
  },
  {
    id: 'village44', lot: 'civicVillage44', district: 'xinyi', name: '四四南村修繕', fish: 800, days: 3, w: 20, d: 14,
    effect: '整修 101 腳下的老眷村，每天去一次。',
    opts: {
      market: { name: '眷村市集', desc: '週末的手作市集，每天逛：飽足 +10、心情 +10。' },
      craft: { name: '文創小店', desc: '老房子裡的小店，每天逛一圈心情 +14，有時候帶回小東西。' },
      story: { name: '老兵故事館', desc: '眷村爺爺奶奶的老照片和故事，每天看心情 +16。' },
    },
  },
  {
    id: 'plaza', lot: 'civicPlaza', district: 'xinyi', name: '信義廣場', fish: 900, days: 4, w: 20, d: 16,
    effect: '市政府前的大廣場，每天去一次。',
    opts: {
      stage: { name: '跨年舞台', desc: '一整年都有表演的大舞台，每天看一段心情 +18。' },
      tree: { name: '巨大聖誕樹', desc: '一棵掛滿燈的大樹，晚上去心情 +20（白天 +10）。' },
      fountain: { name: '音樂噴泉', desc: '跟著音樂跳舞的噴泉，每天看一場心情 +16。' },
    },
  },
  {
    id: 'lamp12', lot: 'civicLamp12', kind: 'lamp', district: 'xinyi', name: '信義巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop12', lot: 'civicShop12', kind: 'shop', district: 'xinyi', name: '信義空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 永和起始線 (James 2026-12-05「永和應該要有自己的一條發展線，然後再往中山大同那邊靠拢」, approved
  // 「可以 開始製作」): three small starter places in 永和 (like 本里's, for a player who starts in 永和),
  // then 中和 → 新店 → 中正 → 大安, which joins 大同 / 中山 / 萬華 / 信義 / 北投 by "either line" gates ----
  {
    id: 'yhBus', lot: 'civicYhBus', district: 'yonghe', name: '永和公車亭', fish: 150, days: 1, w: 12, d: 7,
    effect: '可以坐著休息；在公車亭叫車不用等，車子直接開到旁邊。',
    opts: {
      wood: { name: '木頭涼亭', desc: '斜屋頂的木頭候車亭，很有味道。' },
      glass: { name: '玻璃候車亭', desc: '透明的玻璃和鋼架，乾淨明亮。' },
      mural: { name: '彩繪候車亭', desc: '後牆畫滿了貓和花，等車也不無聊。' },
    },
  },
  {
    id: 'yhCats', lot: 'civicYhCats', district: 'yonghe', name: '永和街貓角落', fish: 150, days: 1, w: 12, d: 10,
    effect: '巷口給街貓的小角落，每天去看一次。',
    opts: {
      station: { name: '餵食站', desc: '有屋頂的餵食站，三個碗排排放。看完街貓有時候會叼東西給你。' },
      house: { name: '小木屋', desc: '三間小木屋給街貓睡，每天摸一摸心情 +20。' },
      plaza: { name: '貓咪廣場', desc: '草地、紙箱塔和隧道，跟街貓一起玩：心情 +10、精神 +10。' },
    },
  },
  {
    id: 'yhGarden', lot: 'civicYhGarden', district: 'yonghe', name: '永和社區小菜園', fish: 250, days: 2, w: 18, d: 14,
    effect: '每天可以去領一份。',
    opts: {
      beds: { name: '一般菜畦', desc: '四塊整整齊齊的菜畦。每天領 2 包蔬菜種子。' },
      herb: { name: '香草花園', desc: '圓形花圃種滿香草。每天領九層塔、青蔥各 1。' },
      greenhouse: { name: '小溫室', desc: '玻璃溫室裡什麼都長得好。每天領 1 樣水果（草莓、番茄或西瓜）。' },
    },
  },
  // ---- 中和 ----
  {
    id: 'hongludi', lot: 'civicHongludi', district: 'zhonghe', opener: true, name: '烘爐地登山口', fish: 600, days: 3, w: 18, d: 14,
    effect: '上烘爐地南山福德宮的登山口；蓋好之後中和就開放了。',
    opts: {
      stairs: { name: '石階步道', desc: '一階一階往上的石階，每天爬一段：精神 +18。' },
      tea: { name: '半山奉茶亭', desc: '爬到一半有人奉茶，每天坐一下：精神 +10、心情 +10。' },
      view: { name: '夜景平台', desc: '看得到整個雙北的平台，晚上去心情 +22（白天 +8）。' },
    },
  },
  {
    id: 'huaxin', lot: 'civicHuaxin', district: 'zhonghe', name: '華新街市集', fish: 500, days: 2, w: 18, d: 12,
    effect: '緬甸街的小市集，每天去逛一次。',
    opts: {
      market: { name: '南洋早市', desc: '一整排南洋小吃攤，每天逛：飽足 +15、心情 +6。' },
      tea: { name: '奶茶鋪', desc: '拉得好高的南洋奶茶，每天喝一杯：精神 +12、心情 +8。' },
      water: { name: '潑水節廣場', desc: '四月有潑水節的小廣場，每天去玩水心情 +16。' },
    },
  },
  {
    id: 'zhPark', lot: 'civicZhPark', district: 'zhonghe', name: '中和公園整修', fish: 450, days: 2, w: 20, d: 16,
    effect: '社區裡的公園，每天去一次。',
    opts: {
      dance: { name: '土風舞廣場', desc: '阿姨們每天早上跳舞的地方，跟著跳精神 +14。' },
      pond: { name: '生態池', desc: '有蝌蚪和蜻蜓的小池塘，每天看一下心情 +14。' },
      kids: { name: '共融遊戲場', desc: '大家都能玩的遊戲場，每天玩一下心情 +15。' },
    },
  },
  {
    id: 'lamp13', lot: 'civicLamp13', kind: 'lamp', district: 'zhonghe', name: '中和巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop13', lot: 'civicShop13', kind: 'shop', district: 'zhonghe', name: '中和空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 新店 ----
  {
    id: 'bitan', lot: 'civicBitan', district: 'xindian', opener: true, name: '碧潭吊橋步道', fish: 700, days: 3, w: 20, d: 14,
    effect: '碧潭邊接到吊橋的河岸步道；蓋好之後新店就開放了。',
    opts: {
      lights: { name: '吊橋夜燈步道', desc: '河岸一排燈接到吊橋，晚上走心情 +20（白天 +8）。' },
      swan: { name: '天鵝船碼頭', desc: '租一艘天鵝船划一圈，每天去心情 +16。' },
      fishing: { name: '碧潭釣魚平台', desc: '伸到潭面的木平台，可以在這裡釣魚。' },
    },
  },
  {
    id: 'xdOld', lot: 'civicXdOld', district: 'xindian', name: '新店老街修繕', fish: 600, days: 3, w: 20, d: 14,
    effect: '整修新店渡口旁的老街，每天去一次。',
    opts: {
      tea: { name: '文山包種茶行', desc: '老茶行請你喝一杯包種茶，每天去：精神 +12、心情 +8。' },
      snack: { name: '古早味點心店', desc: '剛起鍋的炸粿和米苔目，每天吃：飽足 +14、心情 +6。' },
      ferry: { name: '渡船頭小館', desc: '老渡船頭改成的小展館，每天看一下心情 +15。' },
    },
  },
  {
    id: 'hemei', lot: 'civicHemei', district: 'xindian', name: '和美山步道口', fish: 500, days: 2, w: 18, d: 12,
    effect: '碧潭對岸的小山步道，每天去一次。',
    opts: {
      stairs: { name: '木棧階梯', desc: '好走的木頭階梯，每天爬一段：精神 +16。' },
      deck: { name: '看潭平台', desc: '從山上看碧潭和吊橋，每天去心情 +16。' },
      bugs: { name: '昆蟲觀察站', desc: '有放大鏡和圖鑑的小站，每天找一隻蟲：心情 +12，有時撿到好東西。' },
    },
  },
  {
    id: 'lamp14', lot: 'civicLamp14', kind: 'lamp', district: 'xindian', name: '新店巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop14', lot: 'civicShop14', kind: 'shop', district: 'xindian', name: '新店空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 中正 (台北市) ----
  {
    id: 'gongguan', lot: 'civicGongguan', district: 'zhongzheng', opener: true, name: '公館水岸廣場', fish: 800, days: 3, w: 20, d: 16,
    effect: '新店溪邊接到公館的水岸廣場；蓋好之後中正就開放了。',
    opts: {
      deck: { name: '水岸木平台', desc: '河邊的大木平台，每天坐一下看河：精神 +12、心情 +8。' },
      music: { name: '河岸音樂廣場', desc: '週末有樂團在河邊表演，每天聽一段心情 +18。' },
      bike: { name: '單車驛站', desc: '騎河濱的人都在這裡休息，每天坐一下精神 +15。' },
    },
  },
  {
    id: 'memorial', lot: 'civicMemorial', district: 'zhongzheng', name: '自由廣場花園', fish: 800, days: 3, w: 20, d: 16,
    effect: '中正紀念堂旁的大廣場花園，每天去一次。',
    opts: {
      stage: { name: '廣場舞台', desc: '常常有表演的舞台，每天看一段心情 +18。' },
      flowers: { name: '季節花海', desc: '每一季換一種花，每天去拍照心情 +16。' },
      kite: { name: '風箏草坪', desc: '放風箏的大草坪，每天跑一圈：精神 +10、心情 +10。' },
    },
  },
  {
    id: 'guling', lot: 'civicGuling', district: 'zhongzheng', name: '牯嶺街書香小巷', fish: 600, days: 2, w: 18, d: 12,
    effect: '老書街的小巷，每天去一次。',
    opts: {
      books: { name: '舊書攤', desc: '一整排舊書攤，每天翻一本心情 +15，有時撿到好東西。' },
      theatre: { name: '巷口小劇場', desc: '小小的劇場，每天看一段戲心情 +16。' },
      records: { name: '黑膠唱片行', desc: '老闆會放一首老歌給你聽，每天去：精神 +8、心情 +12。' },
    },
  },
  {
    id: 'lamp15', lot: 'civicLamp15', kind: 'lamp', district: 'zhongzheng', name: '中正巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop15', lot: 'civicShop15', kind: 'shop', district: 'zhongzheng', name: '中正空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 大安 (台北市) ----
  {
    id: 'forest', lot: 'civicForest', district: 'daan', opener: true, name: '大安森林公園入口', fish: 900, days: 4, w: 20, d: 16,
    effect: '大安森林公園的新入口；蓋好之後大安就開放了。',
    opts: {
      amphi: { name: '露天音樂台', desc: '有白色大屋頂的音樂台，每天聽一段心情 +18。' },
      pond: { name: '鷺鷥生態池', desc: '池邊站著好多鷺鷥，每天看一下：精神 +10、心情 +10。' },
      lawn: { name: '森林大草坪', desc: '大樹圍起來的草坪，每天躺一下精神 +18。' },
    },
  },
  {
    id: 'yongkang', lot: 'civicYongkang', district: 'daan', name: '永康街巷口', fish: 700, days: 3, w: 18, d: 12,
    effect: '永康街口的小廣場，每天去一次。',
    opts: {
      ice: { name: '芒果冰店', desc: '一大碗芒果冰，每天吃一碗：飽足 +12、心情 +12。' },
      dumpling: { name: '小籠包店', desc: '一籠熱騰騰的小籠包，每天吃：飽足 +18。' },
      teahouse: { name: '老屋茶館', desc: '日式老屋裡喝茶，每天坐一下：精神 +14、心情 +6。' },
    },
  },
  {
    id: 'shida', lot: 'civicShida', district: 'daan', name: '師大夜市廣場', fish: 600, days: 2, w: 18, d: 12,
    effect: '師大夜市旁的小廣場，晚上去逛一圈。',
    opts: {
      stalls: { name: '小吃攤', desc: '燈籠下一排小吃攤，每天逛：飽足 +15、心情 +8。' },
      clothes: { name: '小服飾店', desc: '一間一間的小服飾店，每天逛一圈心情 +15。' },
      seats: { name: '學生座位區', desc: '有長桌的座位區，坐下來吃東西：飽足 +10、精神 +10。' },
    },
  },
  {
    id: 'lamp16', lot: 'civicLamp16', kind: 'lamp', district: 'daan', name: '大安巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop16', lot: 'civicShop16', kind: 'shop', district: 'daan', name: '大安空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 永和線的支線 (James 2026-12-05): 景美 ----
  // (act: what using it once a day is called; fx: what it gives; say: what 小咪 says; night: fun at night,
  // fx.fun by day. These use the shared handler in use() rather than one of their own)
  {
    id: 'jmRiver', lot: 'civicJmRiver', district: 'jingmei', opener: true, name: '景美溪河濱步道', fish: 700, days: 3, w: 20, d: 14,
    effect: '景美橋下沿著景美溪的河濱步道；蓋好之後景美就開放了。',
    opts: {
      egret: { name: '白鷺鷥觀察台', desc: '溪邊的小木台，每天看鷺鷥：精神 +10、心情 +10。', act: '看白鷺鷥', fx: { energy: 10, fun: 10 }, say: ['白鷺鷥一隻腳站著，好像在練功。', '一群白鷺鷥一起飛起來，白白的好漂亮。'] },
      bike: { name: '河濱單車驛站', desc: '騎車的人在這裡休息喝水，每天坐一下精神 +16。', act: '在單車驛站休息', fx: { energy: 16 }, say: ['騎車的阿姨分我一口水，說前面就是木柵了。'] },
      fishing: { name: '景美溪釣魚平台', desc: '伸到溪面的木平台，可以在這裡釣魚。' },
    },
  },
  {
    id: 'jmNight', lot: 'civicJmNight', district: 'jingmei', name: '景美夜市入口', fish: 550, days: 2, w: 18, d: 12,
    effect: '景美夜市的入口廣場，每天去逛一次。',
    opts: {
      stalls: { name: '小吃街', desc: '一攤接一攤，每天逛：飽足 +15、心情 +8。', act: '逛小吃街', fx: { food: 15, fun: 8 }, say: ['臭豆腐外酥內嫩，泡菜好多。', '老闆多送我一顆滷蛋。', '排了好久才買到一份蚵仔煎。'] },
      games: { name: '夜市遊戲攤', desc: '撈金魚、套圈圈、彈珠台，每天玩一次心情 +18。', act: '玩夜市遊戲', fx: { fun: 18 }, say: ['套圈圈套中一隻小貓玩偶！', '撈金魚的網子一下就破了……'] },
      lantern: { name: '燈籠長廊', desc: '掛滿燈籠的長廊，晚上去心情 +20（白天 +8）。', act: '走一趟燈籠長廊', fx: { fun: 8 }, night: 20, say: ['燈籠一盞一盞亮起來，紅紅黃黃的。'], day: ['白天的燈籠沒亮，晚上再來一定很美。'] },
    },
  },
  {
    id: 'xianji', lot: 'civicXianji', district: 'jingmei', name: '仙跡岩登山口', fish: 500, days: 2, w: 18, d: 12,
    effect: '景美的小山，山上有一塊「仙人腳印」的大石頭，每天去一次。',
    opts: {
      stairs: { name: '石階步道', desc: '一路往上的石階，每天爬一段：精神 +16。', act: '爬一段仙跡岩', fx: { energy: 16 }, say: ['石階好陡，爬到一半就喘了，可是風好涼。'] },
      rock: { name: '仙人腳印石', desc: '傳說仙人踩過的大石頭，每天去看一下心情 +14。', act: '去看仙人腳印', fx: { fun: 14 }, say: ['我把腳放進仙人的腳印裡……好大，我的腳只有一點點。'] },
      pavilion: { name: '山頂涼亭', desc: '看得到景美和新店溪的涼亭，每天坐一下：精神 +10、心情 +10。', act: '在山頂涼亭坐一下', fx: { energy: 10, fun: 10 }, say: ['從涼亭看下去，景美溪彎彎的像一條緞帶。'] },
    },
  },
  {
    id: 'lamp17', lot: 'civicLamp17', kind: 'lamp', district: 'jingmei', name: '景美巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop17', lot: 'civicShop17', kind: 'shop', district: 'jingmei', name: '景美空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 木柵 ----
  {
    id: 'zoo', lot: 'civicZoo', district: 'muzha', opener: true, name: '動物園前廣場', fish: 800, days: 3, w: 20, d: 16,
    effect: '動物園門口的大廣場；蓋好之後木柵就開放了。',
    opts: {
      panda: { name: '貓熊造型廣場', desc: '黑白貓熊的大雕塑和溜滑梯，每天去玩心情 +18。', act: '去貓熊廣場玩', fx: { fun: 18 }, say: ['從貓熊的肚子溜下來！', '我跟大貓熊雕塑拍了一張合照。'] },
      gondola: { name: '貓纜候車亭', desc: '坐貓纜上山看夜景，晚上去心情 +22（白天 +10）。', act: '坐一趟貓纜', fx: { fun: 10 }, night: 22, say: ['纜車慢慢爬上山，台北的燈全部亮了。'], day: ['纜車下面是一整片綠綠的茶園。'] },
      picnic: { name: '大草坪野餐區', desc: '樹下的大草坪，每天野餐：飽足 +10、精神 +10。', act: '在草坪上野餐', fx: { food: 10, energy: 10 }, say: ['鋪一塊野餐墊，吃一個三明治，聽得到大象在叫。'] },
    },
  },
  {
    id: 'nccu', lot: 'civicNccu', district: 'muzha', name: '政大河堤', fish: 650, days: 3, w: 20, d: 14,
    effect: '政大旁邊的景美溪河堤，每天去一次。',
    opts: {
      run: { name: '河堤跑道', desc: '一圈一圈的跑道，每天跑一圈：精神 +16。', act: '在河堤跑一圈', fx: { energy: 16 }, say: ['跟校狗一起跑了一圈，牠跑得比我快。'] },
      dogs: { name: '校狗休息站', desc: '學生幫校狗蓋的小站，每天去摸摸心情 +15，有時牠們叼東西給你。', act: '去看校狗', fx: { fun: 15 }, say: ['校狗翻肚子給我摸。', '校狗把頭靠在我身上，暖暖的。'], gift: ['樹枝', '落葉', '瓶蓋'] },
      read: { name: '河堤閱讀長椅', desc: '學生在這裡看書，每天坐一下：精神 +8、心情 +12。', act: '坐在長椅上看書', fx: { energy: 8, fun: 12 }, say: ['旁邊的大學生在念詩，我聽得好認真。'] },
    },
  },
  {
    id: 'mzMarket', lot: 'civicMzMarket', district: 'muzha', name: '木柵市場口', fish: 550, days: 2, w: 18, d: 12,
    effect: '木柵市場門口，每天去一次。',
    opts: {
      tea: { name: '鐵觀音茶行', desc: '木柵鐵觀音，每天喝一杯：精神 +12、心情 +8。', act: '喝一杯鐵觀音', fx: { energy: 12, fun: 8 }, say: ['鐵觀音有一點焙火的香味，暖暖的。'] },
      snack: { name: '市場小吃', desc: '早市的小吃攤，每天吃：飽足 +16。', act: '吃市場小吃', fx: { food: 16 }, say: ['一碗熱熱的米粉湯，加一塊油豆腐。', '肉圓好大一顆，醬好香。'] },
      flowers: { name: '花攤', desc: '老闆娘的花攤，每天逛一下心情 +12，有時送你一包種子。', act: '逛花攤', fx: { fun: 12 }, say: ['老闆娘說今天的玫瑰最香。'], seed: true },
    },
  },
  {
    id: 'lamp18', lot: 'civicLamp18', kind: 'lamp', district: 'muzha', name: '木柵巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop18', lot: 'civicShop18', kind: 'shop', district: 'muzha', name: '木柵空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
  // ---- 深坑 (新北) ----
  {
    id: 'skOld', lot: 'civicSkOld', district: 'shenkeng', opener: true, name: '深坑老街牌樓', fish: 750, days: 3, w: 20, d: 14,
    effect: '深坑老街口的牌樓；蓋好之後深坑就開放了。',
    opts: {
      tofu: { name: '炭烤豆腐攤', desc: '老街口的豆腐攤，每天吃一串：飽足 +16、心情 +4。', act: '吃一串炭烤豆腐', fx: { food: 16, fun: 4 }, say: ['炭烤豆腐刷了好多醬，外面焦焦的。', '麻辣豆腐好辣，嘴巴都麻了！'] },
      brick: { name: '紅磚街屋', desc: '修好的紅磚老街屋，每天走一趟心情 +15。', act: '走一趟紅磚老街', fx: { fun: 15 }, say: ['紅磚牆上的雕花好細，每一間都不一樣。'] },
      tree: { name: '老茄苳樹廣場', desc: '老街口的大茄苳樹，每天在樹下坐一下：精神 +12、心情 +6。', act: '在老茄苳樹下坐一下', fx: { energy: 12, fun: 6 }, say: ['大樹好老，阿嬤說她小時候就在這裡玩了。'] },
    },
  },
  {
    id: 'yonganju', lot: 'civicYonganju', district: 'shenkeng', name: '永安居古厝修繕', fish: 650, days: 3, w: 20, d: 16,
    effect: '黃家的老三合院，每天去一次。',
    opts: {
      yard: { name: '曬穀場', desc: '古厝前的大曬穀場，每天跑一圈：精神 +14。', act: '在曬穀場跑一圈', fx: { energy: 14 }, say: ['曬穀場好大，跟我家的三合院好像，只是大好多。'] },
      tea: { name: '古厝茶坊', desc: '在正廳旁邊喝茶，每天坐一下：精神 +10、心情 +10。', act: '在古厝茶坊喝茶', fx: { energy: 10, fun: 10 }, say: ['茶坊的阿伯說這間厝已經一百多歲了。'] },
      museum: { name: '老物件展間', desc: '老農具和舊家具的小展間，每天看一下心情 +16。', act: '看老物件', fx: { fun: 16 }, say: ['有一台好舊的木頭風鼓，以前用來吹走稻殼。', '展間裡有一張好舊的竹椅，跟拉拉家的好像。'] },
    },
  },
  {
    id: 'skRiver', lot: 'civicSkRiver', district: 'shenkeng', name: '景美溪上游河岸', fish: 550, days: 2, w: 20, d: 14,
    effect: '深坑的景美溪上游，水好清，每天去一次。',
    opts: {
      steps: { name: '親水階梯', desc: '走到水邊的石階，每天去玩水心情 +14。', act: '去親水階梯玩水', fx: { fun: 14 }, say: ['溪水好冰，腳一放進去就縮起來了。'] },
      bamboo: { name: '竹林步道', desc: '溪邊的竹林步道，每天走一段：精神 +15。', act: '走一段竹林步道', fx: { energy: 15 }, say: ['竹林裡好涼，竹葉沙沙沙。'] },
      bridge: { name: '小吊橋', desc: '跨過溪的小吊橋，晚上去心情 +18（白天 +10）。', act: '走一趟小吊橋', fx: { fun: 10 }, night: 18, say: ['小吊橋的燈亮了，溪水亮晶晶的。'], day: ['小吊橋一走就晃，我抓著扶手慢慢走。'] },
    },
  },
  {
    id: 'lamp19', lot: 'civicLamp19', kind: 'lamp', district: 'shenkeng', name: '深坑巷口路燈', fish: 80, days: 1, w: 10, d: 8,
    effect: '晚上巷口亮起來，每晚第一次經過心情 +5。',
    opts: LAMP_OPTS,
  },
  {
    id: 'shop19', lot: 'civicShop19', kind: 'shop', district: 'shenkeng', name: '深坑空店面', fish: 350, days: 2, w: 14, d: 12, shop: true,
    effect: '新店開幕，進去買東西。',
    opts: SHOP_POOL,
  },
];
// 貓貓金鋪 (James 2026-12-05: 「新增兩個建設：貓貓金鋪…」): buy and sell gold once it's built (gold.js).
// `bonus`: added after 板橋新莊 was finished for some players, so it doesn't count towards the
// district being "all built" (the 4% 回饋金 and the 動物之家 gate stay as they were).
// (James 2026-12-05 right after: 「金鋪不用玩家捐 直接蓋就好」: `free`, it stands from the start in
// the look the player picks later if they like. Its 回饋金 counts its listed 500 條, James asked for it.)
LOTS.push({
  id: 'gold', lot: 'civicGold', district: 'banxin', bonus: true, free: true, name: '貓貓金鋪', fish: 500, days: 2, w: 16, d: 12,
  effect: '可以買賣黃金，金價跟著貓咪股市走，漲跌是股市的 3 倍。',
  opts: {
    old: { name: '老銀樓', desc: '紅底金字的大招牌，玻璃櫃裡擺滿金飾，老闆娘會倒茶給你喝。' },
    vault: { name: '貓咪金庫', desc: '石頭外牆和一扇圓圓的大金庫門，門上有貓掌印。' },
    boutique: { name: '金飾精品店', desc: '白色的店面配金色的框，櫥窗打燈，閃閃發亮。' },
  },
});
// 阿咪銀行 (James 2026-12-05, approved design): loans once it's built (bank.js). Next to 貓貓金鋪;
// `bonus` like it (not counted for the district being all built).
LOTS.push({
  id: 'bank', lot: 'civicBank', district: 'banxin', bonus: true, name: '阿咪銀行', fish: 400, days: 2, w: 16, d: 12,
  effect: '可以借錢：小額信貸（日薪 22 倍、30 天還、固定利率 3.5%），在慢慢房屋還能辦房貸。',
  opts: {
    brick: { name: '紅磚老銀行', desc: '紅磚牆、白色石柱和拱門，像日治時代的老銀行。' },
    glass: { name: '玻璃大廳', desc: '整面落地玻璃，裡面有一排櫃台和等候椅。' },
    piggy: { name: '存錢筒銀行', desc: '屋頂上蹲著一隻大大的招財貓存錢筒，投幣孔是天窗。' },
  },
});
// 動物之家 (James 2026-12-05: "街貓中心可以擴建成XX(地區)動物之家…當作建設其中一個亮點來吸引玩家完成
// 其他地區的建設"): one in each district, opened once everything else there is built (`last`), and
// grown in three levels (`levels`: what Lv2 and Lv3 cost). What happens inside is shelter.js.
export const SHELTER_LEVELS = ['收容站', '動物醫療站', '認養廣場'];
for (const [d, lot, near] of [['home', 'civicShelterHome', '街貓之家旁邊'], ['banxin', 'civicShelterBanxin', ''], ['sanchong', 'civicShelterSanchong', ''], ['shilin', 'civicShelterShilin', ''], ['luzhou', 'civicShelterLuzhou', ''], ['tamsui', 'civicShelterTamsui', ''], ['datong', 'civicShelterDatong', ''], ['zhongshan', 'civicShelterZhongshan', ''], ['yonghe', 'civicShelterYonghe', ''], ['wanhua', 'civicShelterWanhua', ''], ['beitou', 'civicShelterBeitou', ''], ['xinyi', 'civicShelterXinyi', ''], ['zhonghe', 'civicShelterZhonghe', ''], ['xindian', 'civicShelterXindian', ''], ['zhongzheng', 'civicShelterZhongzheng', ''], ['daan', 'civicShelterDaan', ''], ['jingmei', 'civicShelterJingmei', ''], ['muzha', 'civicShelterMuzha', ''], ['shenkeng', 'civicShelterShenkeng', '']]) {
  LOTS.push({
    id: `shelter_${d}`, lot, kind: 'shelter', district: d, last: true, name: `${DISTRICTS[d].name}動物之家`, fish: 400, days: 2, w: 20, d: 16,
    levels: [{ fish: 600, days: 3 }, { fish: 900, days: 4 }],
    effect: `${near ? `${near}，` : ''}這一區交到的街貓街犬都會來這裡；擴建後可以照顧受傷的小動物、認養招牌動物回家。`,
    opts: {
      wood: { name: '木屋動物之家', desc: '原木小屋和草地，貓跳台、狗屋都是木頭做的。' },
      brick: { name: '紅磚動物之家', desc: '紅磚平房配拱門，屋簷下一排小窩。' },
      garden: { name: '花園動物之家', desc: '玻璃屋頂的大花園，動物在花叢裡曬太陽。' },
    },
  });
}
// 慢慢捷運 (James 2026-12-06「我接下來想做開通捷運的計畫」「捷運地下化，移動方式為傳送」, mrt.js): every
// station is a lot of its own kind. They sit in a tab of their own (the `mrt` "district", opened by
// the 縫合任務「捷運路網規劃」), so none of them counts towards a real district being built (its
// gates, its 動物之家, its 回饋金 rate). `area` is the district a station stands in: that district
// has to be open, and in a shared world it says whose station it is. 台北車站 stands between two
// (`areas`: either one will do) and is paid for in three phases.
DISTRICTS.mrt = { name: '🚇 捷運', full: '慢慢捷運', need: { mrt: true }, needText: '完成縫合計畫「捷運路網規劃」', opened: '捷運局的委託書到了！選單「城市建設」多了「🚇 捷運」，已經開放的區都可以捐建車站了。' };
export const MRT_PRICE = { stop: 500, hub: 800, big: [500, 500, 500] };
for (const [k, S] of Object.entries(MRT_STATIONS)) {
  const lines = S.lines.map((l) => MRT_LINES[l].name).join('、');
  LOTS.push({
    id: `mrt_${k}`, lot: `mrt_${k}`, kind: 'mrt', district: 'mrt', station: k, ...(S.areas.length > 1 ? { areas: S.areas } : { area: S.areas[0] }),
    name: `${S.name}站`, fish: S.big ? 1500 : S.hub ? MRT_PRICE.hub : MRT_PRICE.stop, days: S.hub ? 3 : 2, w: S.big ? 16 : 8, d: S.big ? 12 : 5,
    ...(S.big ? { phases: MRT_PRICE.big.map((fish) => ({ fish, days: 2 })) } : {}),
    use: S.big ? 'mrtTPE' : S.hub ? 'mrtX' : 'mrt',
    effect: `${lines}${S.hub ? '的轉乘站' : ''}。和同一條線上相鄰的車站都蓋好，那一段隔天早上 7 點通車，就能搭捷運來回。`,
    opts: MRT_OPTS,
  });
}
const LOT = Object.fromEntries(LOTS.map((l) => [l.id, l]));
// the real districts a lot stands in (a station: its area or areas; anything else: its district)
const areasOf = (l) => l.areas || [l.area || l.district];
const READY_AT = 7 * 60;
const dueOf = (startMin, days) => (Math.floor(startMin / 1440) + days) * 1440 + READY_AT;
// 建設節奏 (James 2026-12-05: 「花費魚乾建設城市的速度跟回本的曲線不太平滑，導致只能開著遊戲乾等時間」,
// he took all four fixes A–D): a build of 300 條 or less is done the same evening (20:00, or three
// hours from now if it is started late); anything bigger takes half its listed days (at least 1).
const SMALL = 300;
const buildDays = (days) => Math.max(1, Math.ceil(days / 2));
const buildDue = (startMin, fish, days) => {
  if (fish <= SMALL) { const eve = Math.floor(startMin / 1440) * 1440 + 20 * 60; return eve - startMin >= 180 ? eve : startMin + 180; }
  return dueOf(startMin, buildDays(days));
};
const spanText = (fish, days) => (fish <= SMALL ? '當天晚上' : `${buildDays(days)} 天`);
const AFTER_KINDS = ['photo', 'talk'];
const RUSH = 10; // 趕工: 10 條 for every hour of work left (like the 三合院's 擴建)
const STYLE_DAYS = 2;
const STYLE_EVERY = 30;
const CAT_LOOKS = [
  { coat: '#e39a4b', belly: '#f6dcbc' },
  { coat: '#8e9196', belly: '#c9cbce' },
  { coat: '#2f2b2c', belly: '#f4f1ea' },
  { coat: '#f4efe8', belly: '#ffffff', patches: ['#e08a3a', '#2f2b2c'] },
];

// ---- little model helpers ----
const mats = new Map();
const M = (c) => { if (!mats.has(c)) mats.set(c, toon(c)); return mats.get(c); };
function add(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const glassMat = () => new THREE.MeshLambertMaterial({ color: '#bfe0ea', transparent: true, opacity: 0.45, depthWrite: false });

function textTex(lines, { bg = '#f6efe0', fg = '#3a2f28', w = 256, h = 160, font = 30 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, k) => {
    g.font = `${k === 0 ? 'bold ' : ''}${k === 0 ? font : Math.round(font * 0.72)}px "Noto Sans TC", "PingFang TC", sans-serif`;
    g.fillText(t, w / 2, (h / (n + 1)) * (k + 1));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function board(g, lines, x, y, z, w, h, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(lines, opts) }));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

// a street lamp in a style: post, head, and (on the lamp lot) a real light
function styleLamp(g, st, x, z, h = 3.6) {
  if (st === STREET_STYLES.modern) {
    add(g, C(0.07, 0.09, h), st.post, x, h / 2, z);
    add(g, B(0.7, 0.12, 0.22), st.head, x + 0.3, h, z);
  } else if (st === STREET_STYLES.green) {
    add(g, B(0.22, h, 0.22), st.post, x, h / 2, z);
    add(g, B(0.5, 0.5, 0.5), st.head, x, h + 0.2, z);
    add(g, C(0, 0.45, 0.3, 4), st.post, x, h + 0.6, z).rotation.y = Math.PI / 4;
  } else {
    add(g, C(0.08, 0.14, h), st.post, x, h / 2, z);
    add(g, C(0.22, 0.16, 0.5, 6), st.head, x, h + 0.2, z);
    add(g, C(0.05, 0.28, 0.25, 6), st.post, x, h + 0.55, z);
  }
}

// ---- each version's model, built round the lot's centre (local +z faces the road) ----
// returns nothing; may set g.userData.light / .cats / .glow
const BUILD = {
  lamp(g, opt) {
    const xs = [-3.4, 0, 3.4];
    for (const x of xs) {
      if (opt === 'gas') {
        add(g, C(0.1, 0.18, 4.2), '#2f2b2c', x, 2.1, 2.4);
        add(g, B(0.6, 0.8, 0.6), new THREE.MeshLambertMaterial({ color: '#fff1c9', emissive: '#000000' }), x, 4.5, 2.4);
        add(g, C(0.05, 0.5, 0.35, 4), '#2f2b2c', x, 5.05, 2.4).rotation.y = Math.PI / 4;
      } else if (opt === 'warm') {
        add(g, C(0.08, 0.12, 5), '#8a9096', x, 2.5, 2.4);
        add(g, B(1.2, 0.12, 0.12), '#8a9096', x + 0.55, 5, 2.4);
        add(g, B(0.6, 0.18, 0.4), new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#000000' }), x + 1.05, 4.9, 2.4);
      } else {
        add(g, C(0.09, 0.12, 4), '#f4f2ec', x, 2, 2.4);
        add(g, new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshLambertMaterial({ color: '#fff4d6', emissive: '#000000' }), x, 4.4, 2.4);
        for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.17, 0.34, 4), '#f4f2ec', x + s * 0.28, 4.88, 2.4).rotation.z = -s * 0.3;
      }
    }
    // a bench under the middle lamp
    add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 1.0);
    for (const s of [-1, 1]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', s * 1.1, 0.37, 1.0);
    const light = new THREE.PointLight('#ffd7a0', 0, 26, 1.6);
    light.position.set(0, 4.4, 2.4);
    g.add(light);
    g.userData.light = light;
    g.userData.glow = g.children.filter((m) => m.material?.emissive);
  },
  cats(g, opt) {
    const cat = (k, x, z, a = 0, lie = false) => {
      const m = makeStray({ id: `civicCat${k}`, name: '', ...CAT_LOOKS[k % CAT_LOOKS.length] });
      m.group.position.set(x, 0, z);
      m.group.rotation.y = a;
      if (lie) { m.group.scale.y *= 0.7; m.legs?.forEach((l) => { l.rotation.x = 1.3; }); }
      g.add(m.group);
      (g.userData.cats || (g.userData.cats = [])).push(m);
    };
    if (opt === 'station') {
      for (const [x, z] of [[-3, -2], [3, -2], [-3, 1.5], [3, 1.5]]) add(g, B(0.25, 3.2, 0.25), '#8a5a3a', x, 1.6, z);
      add(g, B(7.4, 0.25, 4.6), '#a0764a', 0, 3.3, -0.25).rotation.x = 0.12;
      for (const x of [-1.6, 0, 1.6]) { add(g, C(0.45, 0.35, 0.25, 14), '#e9e2cf', x, 0.13, -0.6); add(g, C(0.38, 0.38, 0.05, 14), '#c98a3a', x, 0.27, -0.6); }
      add(g, B(1.2, 0.8, 0.8), '#c9a46a', 2.6, 0.4, -1.8);
      cat(0, -1.6, 0.6, Math.PI);
      cat(1, 1.4, 0.8, Math.PI + 0.4);
    } else if (opt === 'house') {
      for (const [k, x] of [[0, -3.4], [1, 0], [2, 3.4]]) {
        add(g, B(2, 1.6, 2), ['#c98a5a', '#a0764a', '#d9b48a'][k], x, 0.8, -1.8);
        const roof = add(g, new THREE.ConeGeometry(1.7, 1.1, 4), '#7a3f2f', x, 2.15, -1.8);
        roof.rotation.y = Math.PI / 4;
        add(g, B(0.8, 0.9, 0.05), '#3a2f28', x, 0.5, -0.78);
      }
      add(g, C(0.25, 0.25, 2.6), '#d9c39a', 4.8, 1.3, 1.4);
      add(g, C(0.7, 0.7, 0.12, 14), '#a0764a', 4.8, 2.6, 1.4);
      cat(2, -2, 1, 0.3, true);
      cat(3, 1.6, 1.4, -0.5, true);
    } else {
      add(g, new THREE.PlaneGeometry(11, 8.5).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.06, 0);
      for (const [x, z, h] of [[-3.5, -2.5, 0.8], [-2, -2.8, 1.6], [-0.4, -3, 2.4]]) add(g, B(1.4, h, 1.4), '#d9b48a', x, h / 2, z);
      const tunnel = add(g, new THREE.CylinderGeometry(0.8, 0.8, 3, 14, 1, true, 0, Math.PI), '#4f8fd8', 2.8, 0.05, -1.5);
      tunnel.rotation.z = Math.PI / 2;
      tunnel.material = new THREE.MeshLambertMaterial({ color: '#4f8fd8', side: THREE.DoubleSide });
      add(g, new THREE.SphereGeometry(0.3, 10, 8), '#e0533a', 1, 0.3, 1.5);
      cat(0, -2, -2.8, 0.2);
      cat(1, 0.5, 1.2, 2.2);
      cat(3, 3.6, 1.6, -2.4);
      const top = g.userData.cats[0];
      if (top) top.group.position.y = 1.6;
    }
  },
  bus(g, opt) {
    const z0 = 0.6;
    if (opt === 'wood') {
      for (const [x, z] of [[-3.4, -1.2], [3.4, -1.2], [-3.4, 1.6], [3.4, 1.6]]) add(g, B(0.3, 3.2, 0.3), '#7a5a3e', x, 1.6, z + z0 - 0.6);
      for (const s of [-1, 1]) { const r = add(g, B(8, 0.2, 2.2), '#8a3a2a', 0, 3.6, s * 0.9 + z0 - 0.6); r.rotation.x = s * 0.35; }
      add(g, B(6.8, 2.6, 0.2), '#a0764a', 0, 1.3, -1.3);
    } else if (opt === 'glass') {
      for (const x of [-3.4, 3.4]) { add(g, B(0.15, 3.2, 0.15), '#8a9096', x, 1.6, -1.3); add(g, B(0.15, 3.2, 0.15), '#8a9096', x, 1.6, 1.2); }
      add(g, B(7.4, 0.15, 3), '#8a9096', 0, 3.25, 0);
      add(g, B(6.8, 2.8, 0.06), glassMat(), 0, 1.6, -1.3);
      for (const x of [-3.4, 3.4]) add(g, B(0.06, 2.8, 2.2), glassMat(), x, 1.6, -0.2);
    } else {
      add(g, B(7.2, 3, 0.4), '#e9e2cf', 0, 1.5, -1.3);
      add(g, B(7.6, 0.3, 3), '#e9e2cf', 0, 3.15, 0);
      for (const x of [-3.5, 3.5]) add(g, B(0.3, 3, 0.3), '#e9e2cf', x, 1.5, 1.2);
      // the mural: cats and flowers painted on the back wall
      const c = document.createElement('canvas');
      c.width = 256; c.height = 112;
      const x2 = c.getContext('2d');
      x2.fillStyle = '#9fd0e8'; x2.fillRect(0, 0, 256, 112);
      x2.fillStyle = '#8fbf6a'; x2.fillRect(0, 80, 256, 32);
      for (let k = 0; k < 9; k++) { x2.fillStyle = ['#e58fa6', '#f6cf2a', '#ffffff'][k % 3]; x2.beginPath(); x2.arc(14 + k * 28, 82, 7, 0, 7); x2.fill(); }
      for (const [x, col] of [[60, '#e39a4b'], [150, '#2f2b2c'], [210, '#f4efe8']]) {
        x2.fillStyle = col; x2.beginPath(); x2.ellipse(x, 60, 22, 16, 0, 0, 7); x2.fill();
        x2.beginPath(); x2.arc(x + 18, 42, 12, 0, 7); x2.fill();
        x2.beginPath(); x2.moveTo(x + 10, 34); x2.lineTo(x + 13, 22); x2.lineTo(x + 18, 32); x2.fill();
        x2.beginPath(); x2.moveTo(x + 20, 32); x2.lineTo(x + 26, 22); x2.lineTo(x + 28, 36); x2.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.7), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(0, 1.5, -1.08);
      g.add(m);
    }
    // the bench, and the bus stop sign by the kerb
    add(g, B(4.4, 0.2, 0.8), opt === 'glass' ? '#8a9096' : '#a0764a', 0, 0.85, -0.6);
    for (const s of [-1, 1]) add(g, B(0.2, 0.85, 0.7), '#5a4a40', s * 1.9, 0.42, -0.6);
    add(g, C(0.07, 0.07, 3.4), '#8a9096', 4.6, 1.7, 2.6);
    board(g, ['公車站', '金門街口'], 4.6, 3.3, 2.65, 1.3, 0.9, { bg: '#2f6fb8', fg: '#ffffff', w: 160, h: 110, font: 34 });
  },
  play(g, opt) {
    add(g, new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), opt === 'tower' ? '#c9a46a' : '#d0644a', 0, 0.06, 0);
    if (opt === 'slide') {
      add(g, B(3, 3.6, 3), '#e9d2a6', -2, 1.8, -2);
      for (const [x, z] of [[-3.3, -3.3], [-0.7, -3.3], [-3.3, -0.7], [-0.7, -0.7]]) { add(g, C(0.45, 0.45, 4.4, 10), '#d9c39a', x, 2.2, z); add(g, new THREE.ConeGeometry(0.6, 1.2, 10), '#c0504d', x, 5, z); }
      add(g, new THREE.ConeGeometry(2.2, 2, 4), '#4f8fd8', -2, 4.6, -2).rotation.y = Math.PI / 4;
      const slide = add(g, B(1.4, 0.2, 6), '#f6cf2a', 1.8, 1.8, -0.2);
      slide.rotation.x = -0.55;
      slide.rotation.y = -0.6;
      add(g, B(0.9, 1.4, 0.1), '#3a2f28', -2, 0.7, -0.48);
    } else if (opt === 'swing') {
      for (const s of [-1, 1]) for (const z of [-1, 1]) { const p = add(g, C(0.1, 0.1, 4.6), '#4f8fd8', s * 3.4, 2.2, -2 + z * 0.9); p.rotation.x = -z * 0.25; }
      add(g, C(0.1, 0.1, 7, 8), '#4f8fd8', 0, 4.4, -2).rotation.z = Math.PI / 2;
      for (const x of [-1.5, 1.5]) {
        for (const s of [-0.4, 0.4]) add(g, C(0.03, 0.03, 3.4, 5), '#8a9096', x + s, 2.7, -2);
        add(g, B(1.1, 0.12, 0.5), '#e0533a', x, 1.0, -2);
      }
      add(g, B(5, 0.3, 4), '#e8d6a6', 2, 0.15, 3);
      add(g, B(5.4, 0.4, 0.3), '#a0764a', 2, 0.2, 1);
      add(g, new THREE.ConeGeometry(0.4, 0.4, 8), '#e0533a', 1.5, 0.5, 3.2);
    } else {
      for (const [x, z, h] of [[-3, -2, 6], [0.5, -3, 4.5], [3.5, -1, 3]]) {
        add(g, C(0.35, 0.35, h, 10), '#d9c39a', x, h / 2, z);
        add(g, C(1.4, 1.4, 0.3, 14), '#a0764a', x, h, z);
      }
      for (const [x, z, y] of [[-1.3, -2.5, 2], [2, -2, 1.5], [-3, -2, 3.2]]) add(g, B(1.8, 0.25, 1.4), '#c98a5a', x, y, z);
      add(g, B(1.6, 1.4, 1.6), '#f6efe0', -3, 6.85, -2);
      add(g, new THREE.SphereGeometry(0.5, 10, 8), '#f6cf2a', 1, 0.5, 2.5);
    }
  },
  garden(g, opt) {
    if (opt === 'beds') {
      for (const [x, z] of [[-4, -3], [4, -3], [-4, 2], [4, 2]]) {
        add(g, B(6, 0.5, 3.4), '#6b4a32', x, 0.25, z);
        for (let k = 0; k < 8; k++) add(g, new THREE.SphereGeometry(0.4, 8, 6), ['#6fae4f', '#8cc063', '#d8432f', '#4f9a3c'][(k + x) & 3], x - 2.4 + (k % 4) * 1.6, 0.75, z - 0.8 + Math.floor(k / 4) * 1.6);
      }
      for (const s of [-1, 1]) add(g, B(17, 0.8, 0.12), '#c9a46a', 0, 0.4, s * 6.5);
    } else if (opt === 'herb') {
      for (const [x, z, r] of [[-4.5, -2, 2.2], [4.5, -2, 2.2], [0, 1.5, 2.6]]) {
        add(g, C(r, r, 0.45, 18), '#6b4a32', x, 0.22, z);
        for (let k = 0; k < 10; k++) { const a = k * 0.63; add(g, new THREE.SphereGeometry(0.32, 7, 5), k % 3 ? '#4f9a3c' : '#7fbf5a', x + Math.cos(a) * r * 0.6, 0.65, z + Math.sin(a) * r * 0.6); }
        add(g, new THREE.SphereGeometry(0.3, 7, 5), '#c27ab0', x, 0.75, z);
      }
      for (const x of [-6, 6]) { add(g, B(0.2, 3, 0.2), '#a0764a', x, 1.5, -5); }
      add(g, B(12.2, 0.2, 0.2), '#a0764a', 0, 3, -5);
      for (let k = 0; k < 10; k++) add(g, new THREE.SphereGeometry(0.35, 7, 5), '#4f8a3a', -5.4 + k * 1.2, 2.8, -5);
    } else {
      const frame = '#f4f2ec';
      add(g, B(12, 0.3, 8), '#6b4a32', 0, 0.15, -1);
      for (const x of [-6, -2, 2, 6]) for (const z of [-5, 3]) add(g, B(0.15, 3.6, 0.15), frame, x, 1.8, z);
      add(g, B(12.3, 0.15, 8.3), frame, 0, 3.6, -1);
      add(g, B(12, 3.5, 8), glassMat(), 0, 1.8, -1);
      const roof = add(g, new THREE.ConeGeometry(7.3, 1.6, 4), glassMat(), 0, 4.4, -1);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.66);
      for (let k = 0; k < 12; k++) add(g, new THREE.SphereGeometry(0.45, 8, 6), ['#4f9a3c', '#e0383e', '#6fae4f', '#f0a030'][k & 3], -4.5 + (k % 6) * 1.8, 0.75, -3 + Math.floor(k / 6) * 3.4);
    }
  },
  river(g, opt) {
    if (opt === 'deck') {
      add(g, B(13, 0.3, 3), '#a0764a', 0, 0.15, -1.5);
      for (let k = -6; k <= 6; k += 1) add(g, B(0.08, 0.02, 3), '#7a5a3e', k, 0.31, -1.5);
      add(g, B(4, 0.3, 3.5), '#a0764a', 4.5, 0.15, -3.6);
      for (const x of [-6.4, 6.4]) add(g, B(0.15, 1.1, 0.15), '#7a5a3e', x, 0.55, -3);
      add(g, B(13, 0.12, 0.12), '#7a5a3e', -2, 1.1, -3);
      add(g, B(4.2, 0.12, 0.12), '#7a5a3e', 4.5, 1.1, -5.35);
      for (const x of [2.5, 6.5]) add(g, B(0.15, 1.1, 0.15), '#7a5a3e', x, 0.55, -5.35);
      add(g, C(0.03, 0.06, 3, 6), '#3a3a3a', 5.6, 1.4, -4.8).rotation.x = -0.5;
      add(g, C(0.35, 0.28, 0.55, 12), '#4f8fd8', 3.6, 0.58, -4.6);
    } else if (opt === 'bike') {
      add(g, new THREE.PlaneGeometry(14, 2.4).rotateX(-Math.PI / 2), '#c0504d', 0, 0.07, -1.8);
      for (let k = -6; k <= 6; k += 2) add(g, new THREE.PlaneGeometry(1, 0.12).rotateX(-Math.PI / 2), '#f4f2ec', k, 0.08, -1.8);
      for (const [x, z] of [[2.5, 0.2], [5.5, 0.2], [2.5, 2.6], [5.5, 2.6]]) add(g, B(0.2, 2.8, 0.2), '#7a5a3e', x, 1.4, z);
      add(g, B(3.8, 0.2, 3.2), '#4f7a3e', 4, 2.9, 1.4);
      add(g, B(2.6, 0.2, 0.7), '#a0764a', 4, 0.7, 1.4);
      add(g, B(0.9, 1.9, 0.8), '#d8432f', -4, 0.95, 1.4);
      add(g, B(0.7, 0.6, 0.05), '#bfe0ea', -4, 1.3, 1.82);
      for (const x of [-1.6, -0.8]) { add(g, new THREE.TorusGeometry(0.35, 0.05, 6, 14), '#2f2b2c', x, 0.4, 0.8); }
    } else {
      add(g, new THREE.PlaneGeometry(14, 7).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.06, 0);
      const cols = ['#f6cf2a', '#ffffff', '#c27ab0', '#e58fa6', '#f0a020'];
      for (let k = 0; k < 40; k++) add(g, new THREE.SphereGeometry(0.2, 6, 5), cols[k % 5], -6.4 + ((k * 37) % 128) / 10, 0.25, -3 + ((k * 53) % 60) / 10);
      add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 0.5);
      for (const x of [-1.1, 1.1]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', x, 0.37, 0.5);
    }
  },
  center(g, opt) {
    if (opt === 'plaza') {
      add(g, new THREE.PlaneGeometry(19, 15).rotateX(-Math.PI / 2), '#c98466', 0, 0.06, 0);
      add(g, B(8, 1.2, 4), '#8a3a2a', 0, 0.6, -5);
      for (const x of [-3.6, 3.6]) add(g, B(0.4, 5, 0.4), '#c0392b', x, 3.7, -6.6);
      add(g, B(8.6, 0.5, 4.6), '#3f6a5a', 0, 6.3, -5).rotation.x = 0.05;
      add(g, C(0.7, 0.9, 4, 10), '#6b5040', 6, 2, 1);
      add(g, new THREE.SphereGeometry(3.2, 12, 10), '#3f7a45', 6, 5.6, 1);
      for (const x of [-3, 0]) { add(g, B(1.4, 0.8, 1.4), '#9a9a92', x, 0.4, 2.5); add(g, B(1.2, 0.05, 1.2), '#e9d8a6', x, 0.82, 2.5); }
    } else if (opt === 'hall') {
      add(g, B(16, 7, 9), '#e9e5dc', 0, 3.5, -2.5);
      add(g, B(16.4, 0.4, 9.4), '#5a6068', 0, 7.2, -2.5);
      for (let k = 0; k < 4; k++) { add(g, B(2.4, 1.6, 0.1), glassMat(), -5.4 + k * 3.6, 5, 2.02); add(g, B(2.4, 1.6, 0.1), glassMat(), -5.4 + k * 3.6, 2, 2.02); }
      add(g, B(3, 3, 0.1), glassMat(), 1.8, 1.5, 2.02);
      board(g, ['社區活動中心'], 0, 6.2, 2.06, 6, 0.9, { bg: '#2f6fb8', fg: '#ffffff', w: 320, h: 48, font: 30 });
    } else {
      add(g, B(14, 6, 9), '#c98a5a', 0, 3, -2.5);
      const roof = add(g, new THREE.ConeGeometry(9.6, 2.6, 4), '#5a4a40', 0, 7.3, -2.5);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.64);
      for (let k = 0; k < 3; k++) add(g, B(2.2, 3, 0.1), glassMat(), -4.4 + k * 4.4, 2.2, 2.02);
      add(g, B(1.8, 3, 0.1), '#7a5a3e', 0, 1.5, 2.03);
      board(g, ['圖書館分館'], 0, 4.8, 2.06, 5, 0.9, { bg: '#4f7a3e', fg: '#ffffff', w: 320, h: 56, font: 32 });
    }
  },
  sanPark(g, opt) {
    add(g, new THREE.PlaneGeometry(19, 15).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    if (opt === 'court') {
      add(g, new THREE.PlaneGeometry(14, 10).rotateX(-Math.PI / 2), '#3f8a5a', 0, 0.07, -1.5);
      add(g, new THREE.PlaneGeometry(10, 7).rotateX(-Math.PI / 2), '#c0504d', 0, 0.08, -1.5);
      for (const [w, d, x, z] of [[14, 0.1, 0, -6.5], [14, 0.1, 0, 3.5], [0.1, 10, -7, -1.5], [0.1, 10, 7, -1.5], [0.1, 10, 0, -1.5]]) add(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#f4f2ec', x, 0.09, z);
      for (const s of [-1, 1]) {
        add(g, C(0.12, 0.12, 3.4), '#5a6068', s * 6.2, 1.7, -1.5);
        add(g, B(0.1, 1.1, 1.8), '#f4f2ec', s * 5.95, 3.4, -1.5);
        add(g, new THREE.TorusGeometry(0.3, 0.04, 6, 14), '#e0703a', s * 5.55, 3.0, -1.5).rotation.x = Math.PI / 2;
      }
      add(g, new THREE.SphereGeometry(0.28, 12, 10), '#e0703a', 1.5, 0.28, 1.2);
    } else if (opt === 'picnic') {
      add(g, C(0.6, 0.8, 4, 10), '#6b5040', -4, 2, -3);
      add(g, new THREE.SphereGeometry(3.4, 12, 10), '#3f7a45', -4, 5.6, -3);
      for (const [x, z] of [[-1, -1], [3.5, 1.5]]) {
        add(g, B(2.6, 0.15, 1.2), '#a0764a', x, 0.85, z);
        for (const s of [-1, 1]) add(g, B(2.6, 0.12, 0.4), '#a0764a', x, 0.5, z + s * 0.95);
        add(g, B(0.15, 0.85, 1), '#7a5a3e', x, 0.42, z);
      }
      add(g, B(1.6, 0.04, 1.4), '#e05a5a', 3.5, 0.94, 1.5);
      add(g, B(0.6, 0.4, 0.4), '#c9a46a', 3.2, 1.15, 1.4);
    } else {
      for (const [w, d, x, z] of [[17, 0.12, 0, -6.5], [0.12, 13, -8.5, 0], [0.12, 13, 8.5, 0], [7, 0.12, -5, 6.5], [7, 0.12, 5, 6.5]]) add(g, B(w, 1.1, d || 0.12), '#8a9096', x, 0.55, z);
      for (const [x, z, h] of [[-4, -3, 0.6], [-2.4, -3.3, 1.0]]) add(g, B(1.2, h, 1.2), '#e0b030', x, h / 2, z);
      for (let k = 0; k < 5; k++) add(g, C(0.12, 0.12, 0.9, 6), k % 2 ? '#e0533a' : '#f4f2ec', 2 + k * 1.1, 0.45, -3);
      add(g, C(0.5, 0.4, 0.4, 12), '#4f8fd8', 5.5, 0.2, 2);
      for (const [k, x, z, a] of [[0, -1, 1, 0.4], [1, 2.5, -0.5, 2.2]]) {
        const d = makeStray({ id: k ? 'dogShiba' : 'parkDog', dog: true, name: '', coat: k ? '#d0803a' : '#e9d8b8', belly: '#f6ecd8' });
        d.group.position.set(x, 0, z);
        d.group.rotation.y = a;
        g.add(d.group);
      }
    }
  },
  temple(g, opt) {
    add(g, new THREE.PlaneGeometry(15, 13).rotateX(-Math.PI / 2), '#c9b8a0', 0, 0.05, 0);
    // the little temple at the back: red pillars, a curved green-tiled roof, a censer in front
    add(g, B(9, 4.2, 4), '#e9d8c0', 0, 2.1, -4);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) add(g, C(0.22, 0.22, 4.2, 10), opt === 'paint' ? '#d0302a' : '#9a4a3a', x, 2.1, -1.8);
    const roof = add(g, B(10.6, 0.5, 5.6), opt === 'paint' ? '#2f8a6a' : '#4f7a6a', 0, 4.6, -3.6);
    roof.rotation.x = 0.06;
    for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.4, 1.2, 6), '#e0b030', s * 5.2, 5.2, -1.2).rotation.z = s * 0.8;
    add(g, B(1.6, 2.6, 0.1), '#8a3a2a', 0, 1.3, -1.95);
    add(g, C(0.7, 0.5, 0.8, 10), '#b08a3a', 0, 0.4, 1);
    add(g, C(0.4, 0.4, 0.2, 10), '#7a5a2a', 0, 0.9, 1);
    for (const s of [-1, 1]) { add(g, B(0.9, 0.6, 0.9), '#9a9a92', s * 3, 0.3, 0); add(g, new THREE.SphereGeometry(0.45, 8, 6), '#b8b8b0', s * 3, 1, 0); }
    if (opt === 'pavilion') {
      for (const [x, z] of [[4.2, 2], [6.6, 2], [4.2, 4.6], [6.6, 4.6]]) add(g, C(0.15, 0.15, 3, 8), '#9a4a3a', x, 1.5, z);
      const r = add(g, new THREE.ConeGeometry(2.6, 1.4, 6), '#2f8a6a', 5.4, 3.7, 3.3);
      r.rotation.y = Math.PI / 6;
      add(g, C(0.6, 0.6, 0.8, 12), '#9a9a92', 5.4, 0.4, 3.3);
      for (const [x, z] of [[4.2, 3.3], [6.6, 3.3]]) add(g, C(0.3, 0.3, 0.5, 10), '#9a9a92', x, 0.25, z);
    } else if (opt === 'stage') {
      add(g, B(5, 1.2, 3), '#8a3a2a', -4.5, 0.6, 3.6);
      for (const x of [-6.8, -2.2]) add(g, B(0.2, 3, 0.2), '#d0302a', x, 2.7, 2.4);
      add(g, B(5, 0.3, 0.2), '#d0302a', -4.5, 4.2, 2.4);
      add(g, B(4.4, 1.6, 0.05), '#e0b030', -4.5, 2.4, 2.25);
      for (let k = 0; k < 3; k++) add(g, B(0.9, 0.4, 0.5), '#a0764a', 2 + k * 1.6, 0.2, 4.5);
    } else {
      for (const x of [-6, 6]) { add(g, B(0.2, 3.6, 0.2), '#d0302a', x, 1.8, 5.5); add(g, new THREE.SphereGeometry(0.4, 10, 8), '#e0302a', x, 3.8, 5.5).scale.y = 1.3; }
      add(g, B(12.2, 0.05, 0.05), '#3a2f28', 0, 3.6, 5.5);
      for (let k = 0; k < 7; k++) add(g, new THREE.SphereGeometry(0.28, 8, 6), '#e0302a', -4.5 + k * 1.5, 3.3, 5.5).scale.y = 1.3;
    }
  },
  creek(g, opt) {
    if (opt === 'steps') {
      for (let k = 0; k < 6; k++) add(g, B(3, 0.3, 1), '#a8a49a', -3 + k * 0.2, 0.15 - k * 0.02, 2.5 - k * 1.1);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(g, C(0.06, 0.06, 1.1, 6), '#7a5a3e', -3 + s * 1.7, 0.55, 2.2 - k * 1.6);
      add(g, B(0.08, 0.08, 6.4), '#7a5a3e', -4.7, 1.1, -0.2);
      add(g, B(0.08, 0.08, 6.4), '#7a5a3e', -1.3, 1.1, -0.2);
      for (const [x, z, r] of [[3, -2, 1.1], [5, 0.5, 0.8], [1.5, 1.5, 0.6]]) add(g, new THREE.SphereGeometry(r, 8, 6), '#8a8a82', x, r * 0.4, z).scale.y = 0.6;
    } else if (opt === 'boardwalk') {
      add(g, B(13, 0.3, 2.4), '#a0764a', 0, 0.3, -1);
      for (let k = -6; k <= 6; k++) add(g, B(0.08, 0.02, 2.4), '#7a5a3e', k, 0.46, -1);
      for (let k = -6; k <= 6; k += 3) add(g, C(0.1, 0.1, 1.2, 6), '#7a5a3e', k, 0.6, -2.2);
      add(g, B(13, 0.1, 0.1), '#7a5a3e', 0, 1.2, -2.2);
      add(g, B(3, 0.3, 2), '#a0764a', 5, 0.3, -3);
    } else {
      add(g, C(3.2, 3.6, 1.2, 12), '#9a968c', 0, 0.6, -1.2).scale.z = 0.7;
      add(g, C(2.6, 3.2, 0.2, 12), '#b0aca2', 0, 1.25, -1.2).scale.z = 0.7;
      for (const [x, z, r] of [[-4.5, 0.5, 1], [4.6, -0.5, 1.2], [3.2, 2, 0.7]]) add(g, new THREE.SphereGeometry(r, 8, 6), '#8a8a82', x, r * 0.4, z).scale.y = 0.6;
    }
  },
  garden2(g, opt) {
    add(g, new THREE.PlaneGeometry(17, 13).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    if (opt === 'roses') {
      for (const z of [-4, -1, 2]) {
        add(g, B(14, 0.5, 1.6), '#6b4a32', 0, 0.25, z);
        for (let k = 0; k < 12; k++) { add(g, new THREE.SphereGeometry(0.35, 8, 6), '#4f8a3a', -6.3 + k * 1.15, 0.75, z); add(g, new THREE.SphereGeometry(0.18, 8, 6), ['#d9304a', '#f0a0b0', '#ffffff'][k % 3], -6.3 + k * 1.15, 1.1, z); }
      }
      for (const x of [-7, 7]) add(g, B(0.2, 2.6, 0.2), '#f4f2ec', x, 1.3, 5);
      add(g, new THREE.TorusGeometry(7, 0.12, 6, 20, Math.PI), '#f4f2ec', 0, 2.6, 5).scale.y = 0.2;
    } else if (opt === 'coop') {
      for (const [x, z] of [[-4.5, -3], [0, -3], [4.5, -3], [-4.5, 1.5], [0, 1.5], [4.5, 1.5]]) {
        add(g, B(3.6, 0.45, 3), '#6b4a32', x, 0.22, z);
        for (let k = 0; k < 4; k++) add(g, new THREE.SphereGeometry(0.35, 8, 6), ['#6fae4f', '#8cc063', '#d8432f', '#f2cf4a'][(k + Math.round(x)) & 3], x - 1 + (k % 2) * 2, 0.7, z - 0.6 + Math.floor(k / 2) * 1.2);
      }
      add(g, B(2, 1.6, 1.2), '#a0764a', -7, 0.8, 5);
      add(g, C(0.4, 0.35, 0.8, 10), '#4f8fd8', 6.5, 0.4, 5);
    } else {
      const cols = ['#f6cf2a', '#e58fa6', '#c27ab0', '#f0a020', '#ffffff', '#7d9be0'];
      for (let k = 0; k < 60; k++) add(g, new THREE.SphereGeometry(0.22, 6, 5), cols[k % 6], -7.5 + ((k * 37) % 150) / 10, 0.3, -5.5 + ((k * 53) % 110) / 10);
      for (let k = 0; k < 6; k++) { const b = add(g, B(0.5, 0.04, 0.3), cols[(k + 2) % 6], -5 + k * 2, 2 + (k % 3) * 0.6, -2 + (k % 2) * 3); b.rotation.y = k; }
      add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 4.5);
      for (const x of [-1.1, 1.1]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', x, 0.37, 4.5);
    }
  },
  ferry(g, opt) {
    if (opt === 'dock') {
      add(g, B(12, 0.3, 5), '#b8a890', 0, 0.15, -0.5);
      for (const x of [-5.5, 5.5]) add(g, C(0.18, 0.2, 1.4, 8), '#5a4a40', x, 0.7, -2.8);
      const boat = new THREE.Group();
      boat.position.set(2, 0.2, -2.4);
      g.add(boat);
      add(boat, B(5, 0.8, 1.8), '#7a5a3e', 0, 0.4, 0);
      add(boat, B(5.2, 0.12, 2), '#a0764a', 0, 0.85, 0);
      add(boat, new THREE.ConeGeometry(0.9, 1.6, 4), '#7a5a3e', 3, 0.4, 0).rotation.z = -Math.PI / 2;
      add(boat, B(2, 1.1, 1.4), '#c9a46a', -0.6, 1.4, 0);
      board(g, ['和尚洲渡口'], -3.5, 1.6, 1.5, 2.6, 0.7, { bg: '#7a2e22', fg: '#f6efe0', w: 256, h: 70, font: 34 });
      add(g, B(0.15, 1.3, 0.15), '#5a4a40', -3.5, 0.65, 1.45);
      add(g, B(2.6, 0.2, 0.8), '#a0764a', -2, 0.75, 0.8);
      for (const x of [-3.1, -0.9]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', x, 0.37, 0.8);
    } else if (opt === 'kite') {
      const hill = add(g, new THREE.SphereGeometry(6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#8fbf6a', 0, 0, -1);
      hill.scale.set(1.1, 0.25, 0.6);
      for (const [x, y, z, c] of [[-3, 6, -2, '#e0533a'], [1, 7.5, -3, '#4f8fd8'], [4, 6.5, -1.5, '#f2cf4a']]) {
        const k = add(g, B(0.9, 0.9, 0.05), c, x, y, z);
        k.rotation.z = Math.PI / 4;
        const line = add(g, B(0.02, y - 1, 0.02), '#f4f2ec', x * 0.7, y / 2 + 0.5, z + 1);
        line.rotation.z = 0.2;
      }
      add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 2.4);
      for (const x of [-1.1, 1.1]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', x, 0.37, 2.4);
    } else {
      for (let k = 0; k < 5; k++) add(g, B(12, 0.3, 1.1), '#bdb8ac', 0, 0.15 - k * 0.04, 2.2 - k * 1.1);
      for (let k = 0; k < 5; k++) add(g, C(0.06, 0.06, 1.1, 6), '#7a8a96', -6 + k * 3, 0.6, 2.6);
      add(g, B(12, 0.08, 0.08), '#7a8a96', 0, 1.15, 2.6);
      add(g, B(3, 0.25, 1.6), '#a0764a', 4.5, 0.2, -3.2);
    }
  },
  heritage(g, opt) {
    // the old red-brick house (the same in all three) with a swallowtail roof, and what it's become
    const brick = '#b8553a';
    add(g, B(14, 4.4, 6), brick, 0, 2.2, -4);
    add(g, B(14.6, 0.5, 6.8), '#7a2e22', 0, 4.65, -4);
    for (const s of [-1, 1]) { const t = add(g, B(1.6, 0.3, 0.6), '#7a2e22', s * 7.4, 5.1, -4); t.rotation.z = s * 0.4; }
    add(g, B(2, 3, 0.1), '#5a2018', 0, 1.5, -0.95);
    for (const x of [-4.5, 4.5]) { add(g, B(1.8, 1.4, 0.1), '#d8c9a0', x, 2.4, -0.95); for (let k = 0; k < 4; k++) add(g, B(0.06, 1.4, 0.12), '#5a2018', x - 0.6 + k * 0.4, 2.4, -0.92); }
    add(g, new THREE.PlaneGeometry(16, 6).rotateX(-Math.PI / 2), '#c9a88a', 0, 0.05, 3);
    if (opt === 'teahouse') {
      board(g, ['老茶館'], 0, 3.6, -0.9, 3, 0.8, { bg: '#2f2b2c', fg: '#e8c070', w: 256, h: 64, font: 36 });
      for (const x of [-4, 0, 4]) {
        add(g, C(0.8, 0.8, 0.1, 14), '#7a2e22', x, 1.2, 3);
        add(g, C(0.1, 0.1, 1.2, 6), '#5a2018', x, 0.6, 3);
        for (const s of [-1, 1]) add(g, C(0.35, 0.35, 0.6, 10), '#5a2018', x + s * 1.2, 0.3, 3);
        add(g, C(0.15, 0.12, 0.2, 8), '#c9a46a', x, 1.35, 3);
      }
    } else if (opt === 'museum') {
      board(g, ['文物展示館'], 0, 3.6, -0.9, 3.6, 0.8, { bg: '#f6efe0', fg: '#7a2e22', w: 300, h: 64, font: 34 });
      for (const x of [-5, -1.7, 1.7, 5]) { add(g, B(2, 1, 1), '#e9e2d4', x, 0.5, 3); add(g, B(1.8, 0.8, 0.9), glassMat(), x, 1.4, 3); }
      add(g, B(1, 0.4, 0.4), '#7a5a3e', -5, 1.2, 3);
      add(g, C(0.3, 0.2, 0.5, 8), '#8a6a4a', -1.7, 1.25, 3);
      add(g, B(1.2, 0.2, 0.4), '#a0764a', 1.7, 1.15, 3);
    } else {
      board(g, ['古厝民宿'], 0, 3.6, -0.9, 3, 0.8, { bg: '#7a2e22', fg: '#f6efe0', w: 256, h: 64, font: 36 });
      add(g, B(3.6, 0.6, 2.2), '#7a2e22', 5, 0.6, 2.6);
      add(g, B(3.4, 0.2, 2), '#f4efe2', 5, 1.0, 2.6);
      for (const [x, z] of [[3.3, 1.6], [6.7, 1.6], [3.3, 3.6], [6.7, 3.6]]) add(g, B(0.15, 2.6, 0.15), '#5a2018', x, 1.3, z);
      add(g, B(3.6, 0.3, 2.2), '#7a2e22', 5, 2.7, 2.6);
      for (const x of [-5, -2.5]) add(g, new THREE.SphereGeometry(0.5, 10, 8), '#d8302a', x, 3.4, -0.4).scale.y = 1.2;
    }
  },
  // phase: how many of the three phases are done (null: the whole thing)
  bridge(g, opt, phase = null) {
    const spans = phase == null ? 3 : phase;
    const col = { wood: '#a0764a', arch: '#f4f2ec', sunset: '#b8735c' }[opt] || '#a0764a';
    const rail = opt === 'arch' ? '#d8dce0' : '#7a5a3e';
    for (let k = 0; k < spans; k++) {
      const x = -4.6 + k * 4.6;
      const deck = add(g, B(4.6, 0.3, 2.6), col, x, opt === 'arch' ? 0.6 + (k === 1 ? 0.5 : 0) : 0.5, -1.4);
      void deck;
      for (const z of [-2.7, -0.1]) { add(g, B(4.6, 0.1, 0.1), rail, x, (opt === 'arch' && k === 1 ? 2.1 : 1.6), z); for (const px of [-2, 0, 2]) add(g, B(0.1, 1, 0.1), rail, x + px, (opt === 'arch' && k === 1 ? 1.6 : 1.1), z); }
      for (const px of [-2, 2]) add(g, C(0.18, 0.2, 1.4, 8), '#7a8a96', x + px, 0.2, -1.4);
      if (opt === 'arch' && k === 1) { const a = add(g, new THREE.TorusGeometry(2.2, 0.12, 6, 20, Math.PI), '#f4f2ec', x, 1.6, -2.7); void a; }
    }
    if (opt === 'sunset' && spans >= 2) {
      add(g, B(3, 0.3, 2.4), col, 0, 0.55, -3.6);
      add(g, B(2.6, 0.2, 0.8), '#5a4a40', 0, 1.0, -3.6);
    }
    if (phase != null) for (const px of [-1, 1]) add(g, B(0.15, 3, 0.15), '#8a9096', -4.6 + spans * 4.6 - 2.2 + px * 0.6, 1.5, -1.4);
  },
  wharf(g, opt) {
    add(g, B(16, 0.3, 8), '#a0764a', 0, 0.15, -1.5);
    for (let k = -7; k <= 7; k++) add(g, B(0.08, 0.02, 8), '#7a5a3e', k, 0.31, -1.5);
    for (let k = -7; k <= 7; k += 3.5) add(g, C(0.1, 0.1, 1.2, 6), '#5a4a40', k, 0.9, -5.4);
    add(g, B(16, 0.1, 0.1), '#5a4a40', 0, 1.5, -5.4);
    if (opt === 'fishing') {
      add(g, B(4, 0.3, 3), '#8a5a3a', 5, 0.35, -4.6);
      add(g, C(0.03, 0.03, 3, 4), '#2f2b2c', 6, 1.6, -5.6).rotation.x = 0.6;
      add(g, B(0.8, 0.6, 0.6), '#4f8fd8', 4, 0.6, -4);
    } else if (opt === 'cafe') {
      for (const x of [-5, 0, 5]) {
        add(g, C(0.7, 0.7, 0.08, 14), '#f4f2ec', x, 1.1, -2);
        add(g, C(0.06, 0.06, 1.1, 6), '#5a4a40', x, 0.55, -2);
        add(g, C(0.05, 0.05, 3, 6), '#5a4a40', x, 1.8, -2);
        add(g, new THREE.ConeGeometry(1.6, 0.7, 8), ['#e0533a', '#4f8fd8', '#f2cf4a'][(x + 5) / 5], x, 3.4, -2);
        for (const s of [-1, 1]) add(g, C(0.3, 0.3, 0.6, 10), '#f4f2ec', x + s * 1.1, 0.6, -2);
      }
    } else {
      add(g, B(7, 0.6, 4), '#5a3a28', 0, 0.6, -3.4);
      for (const x of [-3.2, 3.2]) add(g, B(0.15, 3.6, 0.15), '#2f2b2c', x, 2.4, -5.2);
      add(g, B(6.6, 0.3, 0.3), '#2f2b2c', 0, 4.2, -5.2);
      for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.18, 8, 6), ['#e0533a', '#f2cf4a', '#4f8fd8', '#7fc06a', '#e58fa6'][k], -2.4 + k * 1.2, 4, -5.1);
      add(g, C(0.3, 0.4, 1.2, 8), '#2f2b2c', -2, 1.5, -3.6);
    }
  },
  // ---- 大同 / 中山 (James 2026-12-05) ----
  // the riverside walk by 台北橋 (a river lot: the water is behind, −z)
  tpBridge(g, opt) {
    add(g, B(14, 0.25, 4), opt === 'glow' ? '#8a96a0' : opt === 'bench' ? '#c9b8a0' : '#a0764a', 0, 0.12, -1.5);
    if (opt !== 'glow') for (let k = -6.5; k <= 6.5; k += 1) add(g, B(0.06, 0.02, 4), '#7a5a3e', k, 0.26, -1.5);
    for (let k = -6.5; k <= 6.5; k += 2.6) add(g, B(0.12, 1.1, 0.12), '#5a6068', k, 0.8, -3.4);
    add(g, B(14, 0.1, 0.1), '#5a6068', 0, 1.35, -3.4);
    if (opt === 'glow') {
      for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: ['#fff3c0', '#c0e0ff'][k % 2] })); m.position.set(-6.4 + k * 0.75, 0.3, -1.5 + Math.sin(k) * 1.2); g.add(m); }
      for (const x of [-5, 0, 5]) { add(g, C(0.06, 0.08, 3, 6), '#2f2b2c', x, 1.5, 0.6); add(g, new THREE.SphereGeometry(0.3, 8, 6), '#fff1c9', x, 3.1, 0.6); }
    } else if (opt === 'bench') {
      for (const x of [-4, 0, 4]) { add(g, B(2.6, 0.15, 0.7), '#a0764a', x, 0.7, -1); add(g, B(2.6, 0.6, 0.12), '#a0764a', x, 1.05, -0.65); for (const s2 of [-1, 1]) add(g, B(0.15, 0.7, 0.6), '#2f2b2c', x + s2 * 1.1, 0.35, -1); }
    } else {
      for (const x of [-4.5, 4.5]) { add(g, C(0.4, 0.5, 2.2, 8), '#6b5040', x, 1.1, 1.4); add(g, new THREE.SphereGeometry(1.4, 10, 8), '#4f8a4a', x, 3, 1.4); }
    }
  },
  // 大稻埕碼頭: the quay at the back, what stands on it in front
  dock(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 0);
    for (const x of [-7, -2.5, 2, 6.5]) add(g, C(0.3, 0.35, 0.8, 8), '#3a3a3a', x, 0.4, -5.4);
    if (opt === 'market') {
      [['#d8432f', -5.5], ['#2f7ab8', 0], ['#e0b030', 5.5]].forEach(([c, x]) => {
        add(g, B(4.6, 2.6, 2.4), c, x, 1.3, -2.4);
        for (let k = 0; k < 6; k++) add(g, B(0.05, 2.4, 0.06), '#2f2b2c', x - 2 + k * 0.8, 1.3, -1.18);
        add(g, B(3, 0.1, 1.2), '#f4f2ec', x, 2.4, -0.6).rotation.x = -0.25;
      });
      for (const x of [-3, 3]) { add(g, C(0.6, 0.6, 0.06, 12), '#f4f2ec', x, 0.9, 2.5); add(g, C(0.05, 0.05, 0.9, 6), '#5a4a40', x, 0.45, 2.5); }
      board(g, ['貨櫃市集'], 0, 3.2, -1.1, 3.4, 0.7, { bg: '#2f2b2c', fg: '#ffd27a', w: 256, h: 54, font: 32 });
    } else if (opt === 'sunset') {
      for (let k = 0; k < 5; k++) add(g, B(16, 0.4, 1.4), '#c9b8a0', 0, 0.2 + k * 0.4, 3.6 - k * 1.4);
      for (const x of [-6, 6]) add(g, B(0.2, 2.4, 0.2), '#7a5a3e', x, 2.6, -2.8);
    } else {
      add(g, B(6, 0.3, 4), '#8a5a3a', 4, 0.35, -3.4);
      add(g, C(0.03, 0.03, 3, 4), '#2f2b2c', 5, 1.6, -4.8).rotation.x = 0.6;
      add(g, B(0.8, 0.6, 0.6), '#4f8fd8', 3, 0.6, -2.4);
      add(g, B(2.6, 0.15, 0.7), '#a0764a', -4, 0.7, 0);
    }
  },
  // 迪化街: the old western-style shophouse (the same in all three) and what it's become
  dihua(g, opt) {
    const wall = '#d9c8a8';
    add(g, B(16, 7, 6), wall, 0, 3.5, -4.5);
    add(g, B(16.4, 0.5, 6.4), '#a8452e', 0, 7.25, -4.5);
    add(g, B(6, 1.8, 0.4), wall, 0, 8.4, -1.6);
    add(g, new THREE.CylinderGeometry(1.2, 1.2, 0.4, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2), wall, 0, 9.2, -1.6);
    for (const x of [-6, -2, 2, 6]) add(g, C(0.3, 0.3, 3.4, 10), '#efe4cc', x, 1.7, -1.4);
    for (const x of [-4, 0, 4]) { add(g, B(2.2, 1.8, 0.1), '#7a5a3e', x, 5, -1.45); add(g, B(1.8, 1.4, 0.1), glassMat(), x, 5, -1.4); }
    add(g, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), '#b8a890', 0, 0.05, 3);
    if (opt === 'goods') {
      board(g, ['南北貨行'], 0, 3.8, -1.3, 3.6, 0.8, { bg: '#a8452e', fg: '#ffe6a0', w: 300, h: 64, font: 36 });
      for (const x of [-5, -2.5, 2.5, 5]) { add(g, B(1.8, 0.8, 1.2), '#a0764a', x, 0.4, 0.4); for (let k = 0; k < 3; k++) add(g, new THREE.SphereGeometry(0.22, 6, 5), ['#6b4a2a', '#e0b060', '#d8603a'][k], x - 0.5 + k * 0.5, 0.95, 0.4); }
    } else if (opt === 'tea') {
      board(g, ['老茶行'], 0, 3.8, -1.3, 3, 0.8, { bg: '#2f4a3a', fg: '#e8d8a0', w: 256, h: 64, font: 36 });
      for (const x of [-4, 4]) { add(g, C(0.7, 0.7, 0.1, 14), '#5a3a28', x, 1.1, 2.5); add(g, C(0.1, 0.1, 1.1, 6), '#3a2a20', x, 0.55, 2.5); add(g, C(0.18, 0.14, 0.24, 8), '#c9a46a', x, 1.3, 2.5); }
      for (let k = 0; k < 6; k++) add(g, C(0.3, 0.3, 0.6, 10), '#3f6a4a', -3 + k * 1.2, 0.3, 0.2);
    } else {
      board(g, ['老布莊'], 0, 3.8, -1.3, 3, 0.8, { bg: '#7a2e5a', fg: '#ffffff', w: 256, h: 64, font: 36 });
      const cols = ['#e05a7a', '#4f8fd8', '#f2cf4a', '#6fb06a', '#c27ab0', '#e0703a'];
      for (let k = 0; k < 6; k++) add(g, C(0.3, 0.3, 1.6, 10), cols[k], -4 + k * 1.6, 0.35, 0.6).rotation.z = Math.PI / 2;
    }
  },
  // 花博花海廣場
  expo(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    const cols = ['#f6cf2a', '#e05a7a', '#c27ab0', '#ffffff', '#f0a020', '#e58fa6'];
    if (opt === 'sea') {
      for (let k = 0; k < 90; k++) add(g, new THREE.SphereGeometry(0.22, 6, 5), cols[k % 6], -9 + ((k * 37) % 180) / 10, 0.25, -7 + ((k * 53) % 140) / 10);
      add(g, B(2.6, 0.2, 0.8), '#a0764a', 0, 0.75, 6);
    } else if (opt === 'maze') {
      for (const [w, d, x, z] of [[18, 0.8, 0, -7], [0.8, 14, -9, 0], [0.8, 14, 9, 0], [12, 0.8, -3, -3], [12, 0.8, 3, 1], [12, 0.8, -3, 5]]) {
        add(g, B(w, 1.6, d), '#4f8a4a', x, 0.8, z);
        for (let k = 0; k < Math.max(w, d) / 1.2; k++) add(g, new THREE.SphereGeometry(0.18, 6, 5), cols[k % 6], x + (w > d ? -w / 2 + k * 1.2 : 0), 1.7, z + (w > d ? 0 : -d / 2 + k * 1.2));
      }
    } else {
      add(g, B(12, 5, 8), glassMat(), 0, 2.5, -3);
      add(g, B(12.4, 0.2, 8.4), '#d8dce0', 0, 5.1, -3);
      for (const x of [-6, -2, 2, 6]) add(g, B(0.15, 5, 0.15), '#d8dce0', x, 2.5, 1);
      for (const [x, z] of [[-3, -4], [2, -2], [4, -5]]) { add(g, C(0.2, 0.3, 2.4, 6), '#6b5040', x, 1.2, z); add(g, new THREE.SphereGeometry(1.1, 8, 6), '#2f7a3f', x, 2.8, z); }
    }
    board(g, ['花博花海廣場'], 0, 2.4, 7.6, 4.4, 0.8, { bg: '#4f8a3a', fg: '#ffffff', w: 320, h: 56, font: 32 });
    add(g, B(0.15, 2, 0.15), '#7a5a3e', 0, 1, 7.6);
  },
  // 中山北路林蔭步道: the old camphor trees along the front
  blvd(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 10).rotateX(-Math.PI / 2), opt === 'arcade' ? '#c9c2b4' : '#b8a890', 0, 0.05, 0);
    for (const x of [-6, 0, 6]) { add(g, C(0.45, 0.6, 3.6, 8), '#5a4a3a', x, 1.8, 2.6); add(g, new THREE.SphereGeometry(2.6, 10, 8), '#3f7a45', x, 5, 2.6); }
    if (opt === 'cafe') {
      for (const x of [-3, 3]) { add(g, C(0.6, 0.6, 0.06, 12), '#f4f2ec', x, 0.9, -1); add(g, C(0.05, 0.05, 0.9, 6), '#2f2b2c', x, 0.45, -1); for (const s2 of [-1, 1]) add(g, C(0.28, 0.28, 0.5, 10), '#2f2b2c', x + s2, 0.25, -1); }
      add(g, B(8, 3.2, 3), '#e9e2d4', 0, 1.6, -3.4);
      add(g, B(8.4, 0.3, 3.4), '#2f4a3a', 0, 3.3, -3.4);
      board(g, ['樹下咖啡'], 0, 2.6, -1.85, 3, 0.6, { bg: '#2f4a3a', fg: '#f4ead2', w: 256, h: 54, font: 30 });
    } else if (opt === 'arcade') {
      add(g, B(18, 4, 0.4), '#d8cfc0', 0, 4, -4.6);
      for (let k = -8; k <= 8; k += 4) add(g, B(0.6, 4, 0.6), '#d8cfc0', k, 2, -2.6);
      add(g, B(18, 0.3, 2.6), '#c9c2b4', 0, 4, -3.4);
      for (let k = -6; k <= 6; k += 4) add(g, new THREE.SphereGeometry(0.35, 8, 6), '#d8302a', k, 3.4, -2.8).scale.y = 1.3;
    } else {
      for (let k = -8; k <= 8; k += 1.6) add(g, B(1.4, 0.06, 1.4), '#9a968c', k, 0.08, 0);
      for (const x of [-3, 3]) { add(g, B(2.6, 0.15, 0.7), '#a0764a', x, 0.7, -2.4); for (const s2 of [-1, 1]) add(g, B(0.15, 0.7, 0.6), '#5a4a40', x + s2 * 1.1, 0.35, -2.4); }
    }
  },
  // 圓山老站: the little old station (the same in all three) and what it's become
  yuanshan(g, opt) {
    add(g, B(14, 4.4, 5), '#e8dcc4', 0, 2.2, -4.5);
    const rf = add(g, B(15, 0.4, 6), '#4a5a6a', 0, 4.7, -4.5);
    rf.rotation.x = -0.08;
    add(g, B(2, 3, 0.1), '#5a4a40', 0, 1.5, -1.95);
    for (const x of [-4.5, 4.5]) add(g, B(1.8, 1.4, 0.1), glassMat(), x, 2.4, -1.95);
    board(g, ['圓山'], 0, 3.8, -1.9, 2.4, 0.7, { bg: '#f4f2ec', fg: '#2f4a6a', w: 200, h: 56, font: 36 });
    add(g, B(18, 0.6, 3), '#b8b2a6', 0, 0.3, 1);
    for (const z of [3.4, 4.6]) add(g, B(18, 0.15, 0.2), '#6a6a70', 0, 0.08, z);
    if (opt === 'platform') {
      for (const x of [-5, 0, 5]) { add(g, C(0.6, 0.6, 0.06, 12), '#f4f2ec', x, 1.5, 1); add(g, C(0.05, 0.05, 0.9, 6), '#2f2b2c', x, 1.05, 1); }
    } else if (opt === 'rail') {
      add(g, B(6, 2.4, 2.2), '#2f2b2c', 0, 1.5, 4);
      add(g, C(0.9, 0.9, 3, 12), '#2f2b2c', -1, 1.8, 4).rotation.z = Math.PI / 2;
      add(g, C(0.3, 0.3, 1.2, 8), '#2f2b2c', -2.2, 3.2, 4);
      for (const x of [-2, 0, 2]) add(g, C(0.55, 0.55, 0.2, 12), '#b8473a', x, 0.55, 5.1).rotation.x = Math.PI / 2;
    } else {
      [['#e05a5a', -5], ['#4f8fd8', 0], ['#f2cf4a', 5]].forEach(([c, x]) => { add(g, new THREE.ConeGeometry(1.9, 1.1, 4), c, x, 2.4, 1).rotation.y = Math.PI / 4; add(g, B(2.2, 0.8, 1.4), '#a0764a', x, 1, 1); });
    }
  },
  // 美術公園
  artpark(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    for (const [x, z] of [[-8, -6], [8, -6]]) { add(g, C(0.4, 0.5, 3, 8), '#6b5040', x, 1.5, z); add(g, new THREE.SphereGeometry(2.2, 10, 8), '#3f7a45', x, 4, z); }
    if (opt === 'sculpture') {
      add(g, B(2, 0.6, 2), '#d8d4cc', -3, 0.3, -1);
      add(g, new THREE.SphereGeometry(1, 12, 10), '#e0703a', -3, 1.6, -1);
      for (const s2 of [-1, 1]) add(g, new THREE.ConeGeometry(0.35, 0.7, 4), '#e0703a', -3 + s2 * 0.5, 2.6, -1);
      add(g, new THREE.TorusGeometry(1.4, 0.3, 8, 20), '#4f8fd8', 3, 1.7, 1);
      add(g, B(1.4, 3, 1.4), '#c9c2b4', 5, 1.5, -3).rotation.y = 0.6;
    } else if (opt === 'sketch') {
      for (let k = 0; k < 4; k++) {
        const x = -5 + k * 3.3;
        for (const s2 of [-1, 1]) add(g, B(0.08, 1.8, 0.08), '#7a5a3e', x + s2 * 0.4, 0.9, 1).rotation.z = s2 * 0.12;
        add(g, B(1.1, 0.8, 0.05), ['#f4f2ec', '#fff4d6', '#e0f0ff', '#f4f2ec'][k], x, 1.4, 0.95);
      }
    } else {
      add(g, B(9, 0.8, 5), '#c9c2b4', 0, 0.4, -4);
      const shell = add(g, new THREE.SphereGeometry(4.6, 16, 10, 0, Math.PI, 0, Math.PI / 2), '#f4f2ec', 0, 0.8, -4.5);
      shell.rotation.y = Math.PI;
      for (let k = 0; k < 4; k++) add(g, B(10, 0.3, 0.8), '#a0764a', 0, 0.15, 2 + k * 1.4);
    }
  },
  // ---- 北投、萬華、永和、信義 (James 2026-12-05「D好了」) ----
  // 福和河濱公園: grass by the 新店溪 (the river behind, −z)
  fuhe(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    for (const [x, z] of [[-8, 5], [8, 5]]) { add(g, C(0.4, 0.5, 2.8, 8), '#6b5040', x, 1.4, z); add(g, new THREE.SphereGeometry(2, 10, 8), '#3f7a45', x, 3.6, z); }
    if (opt === 'bike') {
      add(g, B(20, 0.08, 2.6), '#c8584a', 0, 0.09, -3);
      for (let k = -9; k <= 9; k += 2) add(g, B(1, 0.02, 0.15), '#ffffff', k, 0.14, -3);
      for (let k = 0; k < 3; k++) { const x = -6 + k * 1.2; for (const s2 of [-1, 1]) add(g, new THREE.TorusGeometry(0.35, 0.05, 6, 14), '#2f2b2c', x, 0.4, -5.4 + s2 * 0.45).rotation.y = Math.PI / 2; add(g, B(0.06, 0.06, 0.9), '#e0c040', x, 0.6, -5.4); }
    } else if (opt === 'picnic') {
      [['#e05a5a', -4, 0], ['#4f8fd8', 3, -2], ['#f2cf4a', 0, 3]].forEach(([c, x, z]) => { add(g, B(3, 0.04, 2.4), c, x, 0.08, z); add(g, B(0.6, 0.4, 0.4), '#a0764a', x + 0.6, 0.3, z); });
      add(g, new THREE.ConeGeometry(0.6, 0.9, 4), '#e05a5a', -6, 4.6, -3).rotation.z = 0.4;
    } else {
      for (let k = 0; k < 4; k++) add(g, B(12, 0.4, 1.2), '#a0764a', 0, 0.2 + k * 0.4, 2 - k * 1.2);
      for (const x of [-6, 6]) { add(g, C(0.06, 0.08, 3, 6), '#2f2b2c', x, 1.5, -6); add(g, new THREE.SphereGeometry(0.3, 8, 6), '#fff1c9', x, 3.1, -6); }
    }
    board(g, ['福和河濱公園'], 0, 2.2, 7.4, 4.2, 0.8, { bg: '#3f7a45', fg: '#ffffff', w: 320, h: 56, font: 32 });
    add(g, B(0.15, 1.8, 0.15), '#7a5a3e', 0, 0.9, 7.4);
  },
  // 四號公園
  park4(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    for (const [x, z] of [[-8, -6], [8, -6], [-8, 6]]) { add(g, C(0.4, 0.5, 3, 8), '#6b5040', x, 1.5, z); add(g, new THREE.SphereGeometry(2.2, 10, 8), '#3f7a45', x, 4, z); }
    if (opt === 'library') {
      add(g, B(10, 4, 5), '#e8e2d4', 0, 2, -4.5);
      for (const x of [-3, 0, 3]) add(g, B(2, 2.4, 0.1), glassMat(), x, 2, -1.95);
      board(g, ['永和圖書館'], 0, 3.6, -1.9, 3.4, 0.6, { bg: '#2f4a6a', fg: '#ffffff', w: 256, h: 48, font: 30 });
      for (const x of [-3, 3]) { add(g, B(1.6, 1.2, 0.5), '#a0764a', x, 0.6, 2); for (let k = 0; k < 4; k++) add(g, B(0.2, 0.4, 0.35), ['#e05a5a', '#4f8fd8', '#f2cf4a', '#6fb06a'][k], x - 0.6 + k * 0.4, 1.4, 2); }
    } else if (opt === 'skate') {
      add(g, C(6, 6, 0.15, 32), '#c9c8c4', 0, 0.08, 0);
      add(g, new THREE.TorusGeometry(6, 0.15, 6, 32), '#4f8fd8', 0, 0.3, 0).rotation.x = Math.PI / 2;
    } else {
      add(g, B(1.4, 3, 1.4), '#e0703a', -3, 1.5, -2);
      add(g, B(1.2, 0.15, 4.6), '#f2cf4a', -3, 1.6, 0.6).rotation.x = 0.55;
      add(g, B(5, 0.2, 4), '#e8d8a8', 3, 0.1, 1);
      for (const x of [2, 4]) add(g, B(0.1, 2.4, 0.1), '#4f8fd8', x, 1.2, -3);
      add(g, B(2.2, 0.1, 0.1), '#4f8fd8', 3, 2.4, -3);
    }
  },
  // 樂華夜市: the gate arch across the front, stalls behind
  lehua(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#a8a29a', 0, 0.05, 0);
    for (const x of [-7, 7]) add(g, B(0.8, 6, 0.8), '#c83a2a', x, 3, 3);
    add(g, B(15, 1.4, 0.8), '#c83a2a', 0, 6.4, 3);
    board(g, ['樂華夜市'], 0, 6.4, 3.45, 6, 1, { bg: opt === 'neon' ? '#2f2b2c' : '#c83a2a', fg: opt === 'neon' ? '#7af0ff' : '#ffe6a0', w: 320, h: 64, font: 40 });
    if (opt === 'neon') for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), new THREE.MeshBasicMaterial({ color: ['#ff6ad8', '#7af0ff', '#fff36a'][k % 3] })); m.position.set(-6.5 + k, 7.25, 3.4); g.add(m); }
    [['#e0703a', -5], ['#4f8fd8', 0], ['#6fb06a', 5]].forEach(([c, x]) => { add(g, B(3.6, 1.1, 2), '#a0764a', x, 0.55, -3); add(g, B(4, 0.15, 2.6), c, x, 2.6, -3); for (const s2 of [-1, 1]) add(g, B(0.1, 2.6, 0.1), '#5a5a5a', x + s2 * 1.8, 1.3, -2); });
    if (opt === 'lantern') for (let k = -6; k <= 6; k += 2) add(g, new THREE.SphereGeometry(0.4, 8, 6), '#d8302a', k, 3.6, -0.6).scale.y = 1.3;
    else if (opt === 'seats') { add(g, B(14, 0.15, 5), '#4a6a8a', 0, 3.2, -0.5); for (const x of [-4, 0, 4]) { add(g, B(2, 0.1, 1), '#e8e2d4', x, 0.8, 0); for (const s2 of [-1, 1]) add(g, C(0.25, 0.25, 0.45, 8), '#d8302a', x, 0.22, s2 * 1); } }
  },
  // 剝皮寮: the red brick arcade (the same in all three) and what it's become
  bopiliao(g, opt) {
    const brick = '#a8523a';
    add(g, B(16, 5, 5), brick, 0, 2.5, -4.5);
    add(g, B(16.4, 0.4, 5.4), '#6a3a2a', 0, 5.2, -4.5);
    for (const x of [-6, -2, 2, 6]) { add(g, B(0.7, 3.2, 0.7), brick, x, 1.6, -1.6); }
    for (const x of [-4, 0, 4]) add(g, new THREE.TorusGeometry(1.4, 0.3, 6, 12, Math.PI), brick, x, 3.1, -1.6);
    add(g, B(16, 0.5, 0.7), brick, 0, 4.6, -1.6);
    add(g, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), '#b8a890', 0, 0.05, 2.5);
    if (opt === 'books') {
      board(g, ['老書店'], 0, 4.1, -1.2, 3, 0.7, { bg: '#2f2b2c', fg: '#f4ead2', w: 256, h: 60, font: 36 });
      for (const x of [-4, 4]) for (let k = 0; k < 5; k++) add(g, B(1.4, 0.18, 1), ['#c8a070', '#8a6a4a', '#e0d0b0'][k % 3], x, 0.1 + k * 0.18, 1);
    } else if (opt === 'candy') {
      board(g, ['柑仔店'], 0, 4.1, -1.2, 3, 0.7, { bg: '#e0b030', fg: '#7a2e22', w: 256, h: 60, font: 36 });
      add(g, B(4, 0.9, 1.2), '#a0764a', 0, 0.45, 0.6);
      for (let k = 0; k < 6; k++) add(g, C(0.15, 0.15, 0.5, 8), ['#7ad0e0', '#f2cf4a', '#e05a7a'][k % 3], -1.5 + k * 0.6, 1.15, 0.6);
    } else for (const x of [-5, 5]) add(g, new THREE.SphereGeometry(0.4, 8, 6), '#d8302a', x, 3.6, -0.8).scale.y = 1.3;
  },
  // 龍山寺前廣場: the temple roofline at the back
  longshan(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#c9c2b4', 0, 0.05, 0);
    add(g, B(14, 3.5, 3), '#a8452e', 0, 1.75, -6.2);
    const roof = add(g, B(16, 0.5, 4), '#3a5a4a', 0, 3.8, -6.2); roof.rotation.x = 0.05;
    for (const s2 of [-1, 1]) add(g, new THREE.ConeGeometry(0.4, 1.4, 6), '#e0b030', s2 * 7.6, 4.4, -6.2).rotation.z = -s2 * 0.6;
    if (opt === 'pond') {
      add(g, B(8, 0.3, 5), '#4f7ab0', 3, 0.2, 2);
      add(g, B(1.6, 2.4, 1.4), '#7a7a72', 6.4, 1.2, 0.4);
      add(g, B(0.8, 2, 0.2), '#a8d0f0', 6.4, 1.1, 1.2);
      for (let k = 0; k < 4; k++) add(g, B(0.5, 0.12, 0.2), k % 2 ? '#e0703a' : '#f4f2ec', 1 + k * 1.2, 0.4, 2 + (k % 2) * 0.8);
    } else if (opt === 'lantern') {
      for (let k = -8; k <= 8; k += 4) { add(g, C(0.06, 0.06, 3, 6), '#5a4a40', k, 1.5, 2); }
      add(g, B(16, 0.06, 0.06), '#5a4a40', 0, 3, 2);
      for (let k = -7; k <= 7; k += 1.4) add(g, new THREE.SphereGeometry(0.32, 8, 6), '#d8302a', k, 2.6, 2).scale.y = 1.3;
    } else {
      add(g, B(8, 1.2, 4), '#a0764a', 0, 0.6, 1);
      add(g, B(8, 3, 0.2), '#c83a2a', 0, 2.7, -0.9);
      for (const x of [-3.8, 3.8]) add(g, B(0.2, 3, 0.2), '#e0b030', x, 2.7, 3);
      add(g, B(8, 0.4, 0.2), '#e0b030', 0, 4.3, 3);
      for (let k = 0; k < 4; k++) add(g, B(2, 0.15, 0.5), '#a0764a', -3 + k * 2, 0.45, 5.6);
    }
  },
  // 西門町
  ximen(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 0);
    if (opt === 'busker') {
      add(g, C(2.4, 2.4, 0.3, 20), '#e0703a', 0, 0.15, -1);
      add(g, C(0.05, 0.05, 1.6, 6), '#2f2b2c', 0, 1.1, -1.6);
      for (let k = 0; k < 7; k++) add(g, B(0.6, 0.4, 0.6), '#4f8fd8', -4 + k * 1.3, 0.2, 3.5);
    } else if (opt === 'poster') {
      add(g, B(16, 6, 0.6), '#e8e2d4', 0, 3, -5);
      [['#d8302a', -5], ['#2f7ab8', 0], ['#e0b030', 5]].forEach(([c, x]) => { add(g, B(4.4, 5, 0.1), c, x, 3.2, -4.65); add(g, new THREE.SphereGeometry(0.9, 10, 8), '#f4d8b8', x, 4, -4.5).scale.z = 0.2; });
    } else {
      const cols = ['#e05a5a', '#f0a020', '#f2cf4a', '#6fb06a', '#4f8fd8', '#c27ab0'];
      for (let k = 0; k < 6; k++) add(g, B(16, 0.03, 0.9), cols[k], 0, 0.08, -3 + k * 1.3);
      for (const x of [-8, 8]) add(g, B(0.4, 4, 3), '#2f2b2c', x, 2, -5);
    }
    board(g, ['西門町'], 0, 4.6, 5.4, 3, 0.8, { bg: '#d8302a', fg: '#ffffff', w: 256, h: 64, font: 38 });
    add(g, B(0.2, 4.2, 0.2), '#5a5a5a', 0, 2.1, 5.4);
  },
  // 北投溫泉親水公園: warm stream across the middle, steam over it
  hotspring(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    add(g, B(20, 0.12, 3), '#9ad0c8', 0, 0.1, -3);
    for (let k = 0; k < 6; k++) { const m = add(g, new THREE.SphereGeometry(0.6, 8, 6), '#f4f6f4', -8 + k * 3.2, 0.9, -3); m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.35; }
    if (opt === 'footbath') {
      add(g, B(8, 0.6, 3.2), '#8a8478', 0, 0.3, 2);
      add(g, B(7, 0.1, 2.2), '#9ad0c8', 0, 0.62, 2);
      for (const x of [-3, 0, 3]) add(g, B(1.6, 0.4, 0.5), '#a0764a', x, 0.8, 3.6);
    } else if (opt === 'egg') {
      add(g, B(4, 2.4, 2.6), '#c9a070', 0, 1.2, 3);
      add(g, B(4.4, 0.2, 3), '#6a4a3a', 0, 2.5, 3);
      board(g, ['溫泉蛋'], 0, 1.8, 4.35, 2.4, 0.6, { bg: '#f4ead2', fg: '#7a2e22', w: 200, h: 50, font: 32 });
      for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.16, 8, 6), '#f4ecd8', -1 + k * 0.5, 0.25, -1.5).scale.y = 1.3;
    } else {
      add(g, B(18, 0.25, 2), '#a0764a', 0, 0.3, 1);
      for (const [x, z] of [[-6, 5], [0, 5.5], [6, 5]]) { add(g, C(0.3, 0.4, 2.6, 8), '#6b5040', x, 1.3, z); add(g, new THREE.SphereGeometry(1.8, 10, 8), ['#d84a2a', '#e0703a', '#c8302a'][(x + 6) / 6], x, 3.3, z); }
    }
  },
  // 溫泉老湯屋: the old Japanese bathhouse (the same in all three)
  bathhouse(g, opt) {
    add(g, B(16, 4.6, 6), '#c9a878', 0, 2.3, -4.5);
    const r1 = add(g, B(17, 0.4, 7), '#3a3a44', 0, 4.9, -4.5); r1.rotation.x = 0.06;
    for (const x of [-6, -2, 2, 6]) add(g, B(0.25, 4.6, 0.25), '#5a3a28', x, 2.3, -1.4);
    for (const x of [-4, 4]) add(g, B(2.4, 1.8, 0.1), '#f4ecd8', x, 2.6, -1.45);
    add(g, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), '#b8a890', 0, 0.05, 2.5);
    if (opt === 'wood') { board(g, ['湯'], 0, 3.2, -1.4, 1.6, 1.2, { bg: '#2f4a6a', fg: '#ffffff', w: 128, h: 96, font: 70 }); add(g, C(1, 1, 0.8, 16), '#a0764a', 3, 0.4, 2); }
    else if (opt === 'museum') { board(g, ['溫泉文物'], 0, 3.2, -1.4, 3, 0.7, { bg: '#5a3a28', fg: '#f4ead2', w: 256, h: 60, font: 34 }); for (const x of [-3, 3]) add(g, C(0.7, 0.6, 1, 12), '#8a6a4a', x, 0.5, 1.5); }
    else { board(g, ['茶室'], 0, 3.2, -1.4, 2.2, 0.7, { bg: '#3f6a4a', fg: '#f4ead2', w: 200, h: 60, font: 36 }); add(g, B(3, 0.4, 2), '#c8b070', 0, 0.2, 1.5); add(g, C(0.18, 0.14, 0.24, 8), '#c9a46a', 0, 0.55, 1.5); }
  },
  // 北投公園
  beitouPark(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    for (const [x, z] of [[-8, -6], [8, -6], [8, 6]]) { add(g, C(0.5, 0.6, 3.4, 8), '#5a4a3a', x, 1.7, z); add(g, new THREE.SphereGeometry(2.6, 10, 8), '#2f6a3f', x, 4.4, z); }
    if (opt === 'pavilion') {
      for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) add(g, C(0.15, 0.15, 2.8, 8), '#a8452e', x, 1.4, z);
      add(g, new THREE.ConeGeometry(3.4, 1.6, 6), '#3a5a4a', 0, 3.6, 0);
      for (let k = -8; k <= 8; k += 1.6) add(g, B(1.3, 0.06, 1.3), '#9a968c', k, 0.08, 5);
    } else if (opt === 'reading') {
      for (const x of [-4, 0, 4]) { add(g, B(1.4, 0.5, 1.2), '#a0764a', x, 0.25, 0); add(g, B(1.4, 0.9, 0.2), '#a0764a', x, 0.9, -0.5).rotation.x = -0.4; }
      add(g, B(3, 1.6, 0.6), '#7a5a3e', 0, 0.8, -4);
    } else {
      add(g, B(3, 0.12, 16), '#9ad0c8', 0, 0.1, 0);
      for (let k = -6; k <= 6; k += 3) add(g, new THREE.SphereGeometry(0.5, 8, 6), '#8a8478', 1.8, 0.25, k).scale.y = 0.5;
    }
  },
  // 信義空中步道 (three phases, like 淡水's bridge): pillars and a deck in the air
  skywalk(g, opt, phase = null) {
    const spans = phase == null ? 3 : phase;
    const col = { glass: '#d8dce0', green: '#c8c2b4', light: '#4a4a5a' }[opt] || '#d8dce0';
    for (let k = 0; k < spans; k++) {
      const x = -6 + k * 6;
      add(g, B(6, 0.4, 3.4), col, x, 5, -1);
      for (const px of [-2.6, 2.6]) add(g, C(0.3, 0.3, 5, 10), '#8a9096', x + px, 2.5, -1);
      for (const z of [-2.7, 0.7]) add(g, B(6, 1.1, 0.08), opt === 'glass' ? glassMat() : '#8a9096', x, 5.75, z);
      if (opt === 'green') for (const z of [-2.4, 0.4]) for (const px of [-2, 0, 2]) add(g, new THREE.SphereGeometry(0.45, 8, 6), '#4f8a4a', x + px, 5.5, z);
      if (opt === 'light') for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 2.8), new THREE.MeshBasicMaterial({ color: ['#ff6ad8', '#7af0ff', '#fff36a', '#8a7aff', '#7aff9a'][(j + k) % 5] })); m.position.set(x - 2.4 + j * 1.2, 5.22, -1); g.add(m); }
    }
    if (spans >= 1) { add(g, B(2.6, 5, 1.2), '#8a9096', -8.4, 2.5, -1); for (let k = 0; k < 8; k++) add(g, B(1.2, 0.2, 1.2), '#c9c2b4', -8.4 + (k % 2 ? 0.3 : -0.3), 0.3 + k * 0.6, 0.6 + k * 0.05); }
    if (phase != null) for (const px of [-1, 1]) add(g, B(0.15, 5.6, 0.15), '#8a9096', -6 + spans * 6 - 3 + px * 0.6, 2.8, -1);
  },
  // 象山步道口: the hill at the back
  elephant(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    const hill = add(g, new THREE.SphereGeometry(8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#3f7a45', 0, 0, -8); hill.scale.y = 0.8;
    if (opt === 'stairs') for (let k = 0; k < 8; k++) add(g, B(2.4, 0.3, 0.9), '#a0764a', 0, 0.15 + k * 0.45, 2 - k * 0.9);
    else if (opt === 'deck') { add(g, B(8, 0.4, 4), '#a0764a', 0, 2.5, -1); for (const x of [-3.6, 3.6]) add(g, B(0.3, 2.5, 0.3), '#7a5a3e', x, 1.25, 0.8); add(g, B(8, 0.1, 0.1), '#7a5a3e', 0, 3.4, 0.9); }
    else { for (let k = 0; k < 3; k++) { const x = -3 + k * 3; for (const a of [0, 2.1, 4.2]) add(g, C(0.03, 0.03, 1.5, 4), '#2f2b2c', x + Math.cos(a) * 0.3, 0.75, 1 + Math.sin(a) * 0.3).rotation.z = 0.2; add(g, B(0.4, 0.3, 0.3), '#2f2b2c', x, 1.6, 1); } }
    board(g, ['象山步道'], 4, 1.8, 4.5, 3, 0.7, { bg: '#3f6a4a', fg: '#ffffff', w: 256, h: 56, font: 34 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', 4, 0.8, 4.5);
  },
  // 四四南村: the low old 眷村 houses (the same in all three)
  village44(g, opt) {
    add(g, B(16, 3.4, 5), '#d8d0c0', 0, 1.7, -4.5);
    add(g, B(16.4, 0.4, 5.4), '#6a6a70', 0, 3.6, -4.5);
    for (const x of [-5, 0, 5]) { add(g, B(1.4, 2.2, 0.1), '#4a6a8a', x, 1.1, -1.95); add(g, B(1.2, 1, 0.1), glassMat(), x + 2, 1.8, -1.95); }
    add(g, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 2.5);
    if (opt === 'market') [['#e05a5a', -5], ['#4f8fd8', 0], ['#f2cf4a', 5]].forEach(([c, x]) => { add(g, new THREE.ConeGeometry(1.9, 1.1, 4), c, x, 2.4, 1.5).rotation.y = Math.PI / 4; add(g, B(2.2, 0.8, 1.4), '#a0764a', x, 1, 1.5); });
    else if (opt === 'craft') { board(g, ['文創小店'], 0, 2.8, -1.9, 3, 0.6, { bg: '#2f2b2c', fg: '#ffd27a', w: 256, h: 50, font: 30 }); for (const x of [-3, 3]) add(g, B(1.6, 1, 0.8), '#c9a070', x, 0.5, 1); }
    else { board(g, ['眷村故事館'], 0, 2.8, -1.9, 3.4, 0.6, { bg: '#4a6a8a', fg: '#ffffff', w: 280, h: 50, font: 30 }); for (const x of [-4, 0, 4]) add(g, B(1.4, 1.2, 0.08), '#e8e2d4', x, 1.6, 1.4); }
  },
  // 信義廣場
  plaza(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#c9c8c4', 0, 0.05, 0);
    for (let k = -8; k <= 8; k += 4) add(g, B(0.1, 0.02, 16), '#a8a49c', k, 0.07, 0);
    if (opt === 'stage') {
      add(g, B(12, 1.2, 6), '#2f2b2c', 0, 0.6, -4);
      for (const x of [-5.8, 5.8]) add(g, B(0.4, 7, 0.4), '#5a5a62', x, 3.5, -6.8);
      add(g, B(12, 0.6, 0.6), '#5a5a62', 0, 7, -6.8);
      for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff6ad8', '#7af0ff', '#fff36a'][k % 3] })); m.position.set(-5 + k * 2, 6.6, -6.6); g.add(m); }
    } else if (opt === 'tree') {
      add(g, C(0.5, 0.6, 1.4, 8), '#6b5040', 0, 0.7, -1);
      for (let k = 0; k < 4; k++) add(g, new THREE.ConeGeometry(3.4 - k * 0.7, 2.6, 12), '#2f6a3f', 0, 2.2 + k * 1.6, -1);
      for (let k = 0; k < 24; k++) { const a = k * 1.3; const y = 1.8 + (k % 6) * 1.1; const rr = 3 - (k % 6) * 0.45; const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshBasicMaterial({ color: ['#fff36a', '#ff6a6a', '#7af0ff'][k % 3] })); m.position.set(Math.cos(a) * rr, y, -1 + Math.sin(a) * rr); g.add(m); }
      add(g, new THREE.OctahedronGeometry(0.5), '#f2cf4a', 0, 8.9, -1);
    } else {
      add(g, C(4, 4.2, 0.6, 24), '#8a9096', 0, 0.3, -1);
      add(g, C(3.7, 3.7, 0.1, 24), '#7ab0e0', 0, 0.62, -1);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(g, C(0.08, 0.15, 2 + (k % 3), 6), '#d8ecf8', Math.cos(a) * 2.4, 1.6 + (k % 3) / 2, -1 + Math.sin(a) * 2.4); }
      add(g, C(0.15, 0.3, 4, 8), '#d8ecf8', 0, 2.6, -1);
    }
  },
  // ---- 永和起始線 (James 2026-12-05): 永和's three starter places look like 本里's ----
  yhBus(g, opt) { BUILD.bus(g, opt); },
  yhCats(g, opt) { BUILD.cats(g, opt); },
  yhGarden(g, opt) { BUILD.garden(g, opt); },
  // 烘爐地登山口: the hill behind, the temple's roof up on it
  hongludi(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    const hill = add(g, new THREE.SphereGeometry(8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#3f7a45', 0, 0, -9); hill.scale.y = 0.9;
    add(g, B(3, 1.2, 2), '#c83a2a', 0, 7.5, -10);
    add(g, new THREE.ConeGeometry(2.4, 1, 4), '#e0b030', 0, 8.6, -10).rotation.y = Math.PI / 4;
    for (const x of [-3, 3]) add(g, B(0.5, 4, 0.5), '#c83a2a', x, 2, 4);
    add(g, B(7, 0.6, 0.6), '#c83a2a', 0, 4.2, 4);
    board(g, ['烘爐地'], 0, 4.2, 4.35, 3, 0.55, { bg: '#c83a2a', fg: '#ffe6a0', w: 220, h: 46, font: 32 });
    if (opt === 'stairs') for (let k = 0; k < 9; k++) add(g, B(2.6, 0.3, 0.9), '#9a968c', 0, 0.15 + k * 0.42, 2 - k * 0.9);
    else if (opt === 'tea') { add(g, B(5, 0.2, 3.4), '#8a3a2a', 0, 2.9, -1).rotation.x = 0.1; for (const [x, z] of [[-2.2, -2.4], [2.2, -2.4], [-2.2, 0.4], [2.2, 0.4]]) add(g, B(0.2, 2.8, 0.2), '#7a5a3e', x, 1.4, z); add(g, B(3, 0.8, 1.2), '#a0764a', 0, 0.4, -1); for (let k = 0; k < 4; k++) add(g, C(0.12, 0.1, 0.2, 8), '#f4ecd8', -1 + k * 0.6, 0.9, -1); }
    else { add(g, B(9, 0.4, 4), '#a0764a', 0, 1.8, -2); for (const x of [-4.2, 4.2]) add(g, B(0.3, 1.8, 0.3), '#7a5a3e', x, 0.9, -0.2); add(g, B(9, 0.1, 0.1), '#7a5a3e', 0, 2.7, -0.1); for (const x of [-3, 0, 3]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff1c9' })); m.position.set(x, 3, -0.1); g.add(m); } }
  },
  // 華新街: southeast-asian stalls under coloured awnings
  huaxin(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#b8a890', 0, 0.05, 0);
    board(g, ['華新街'], 0, 4.4, 5.2, 3, 0.7, { bg: '#d8a020', fg: '#7a2e22', w: 240, h: 56, font: 36 });
    add(g, B(0.2, 4, 0.2), '#5a5a5a', 0, 2, 5.2);
    if (opt === 'market') [['#e0703a', -5], ['#2f8a6a', 0], ['#d8a020', 5]].forEach(([c, x]) => { add(g, B(3.6, 1, 2), '#a0764a', x, 0.5, -2); add(g, B(4, 0.15, 2.6), c, x, 2.6, -2); for (const s2 of [-1, 1]) add(g, B(0.1, 2.6, 0.1), '#5a5a5a', x + s2 * 1.8, 1.3, -1); for (let k = 0; k < 3; k++) add(g, C(0.3, 0.25, 0.2, 10), '#f4ecd8', x - 1 + k, 1.1, -2); });
    else if (opt === 'tea') { add(g, B(10, 3.4, 4), '#e8d8b0', 0, 1.7, -3.5); add(g, B(10.4, 0.3, 4.4), '#2f8a6a', 0, 3.5, -3.5); add(g, B(4, 1.1, 1), '#a0764a', 0, 0.55, -1); for (let k = 0; k < 5; k++) add(g, C(0.14, 0.12, 0.4, 8), '#c9905a', -1.6 + k * 0.8, 1.3, -1); for (const x of [-4, 4]) { add(g, C(0.6, 0.6, 0.08, 12), '#e8e2d4', x, 0.8, 2); for (const s2 of [-1, 1]) add(g, C(0.25, 0.25, 0.45, 8), '#2f8a6a', x + s2 * 1, 0.22, 2); } }
    else { add(g, C(4, 4, 0.2, 24), '#7ab0e0', 0, 0.1, -1); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; add(g, C(0.06, 0.12, 1.6, 6), '#d8ecf8', Math.cos(a) * 2.6, 1, -1 + Math.sin(a) * 2.6); } for (let k = -6; k <= 6; k += 2) add(g, B(1.2, 0.8, 0.02), ['#e05a5a', '#f2cf4a', '#4f8fd8', '#6fb06a'][(k / 2 + 3) % 4], k, 4.6, -4); }
  },
  // 中和公園
  zhPark(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 0);
    for (const [x, z] of [[-8, -6], [8, -6], [8, 6]]) { add(g, C(0.4, 0.5, 3, 8), '#6b5040', x, 1.5, z); add(g, new THREE.SphereGeometry(2.2, 10, 8), '#3f7a45', x, 4, z); }
    if (opt === 'dance') { add(g, C(5, 5, 0.12, 24), '#c9c2b4', 0, 0.08, 0); add(g, B(0.8, 0.6, 0.5), '#2f2b2c', -4.6, 0.3, -3.4); }
    else if (opt === 'pond') { add(g, C(4, 4, 0.15, 20), '#4f7ab0', -1, 0.1, 0).scale.z = 0.7; for (let k = 0; k < 6; k++) add(g, C(0.05, 0.05, 1.4, 4), '#5a8a3a', 2.6 + (k % 3) * 0.4, 0.7, -1 + k * 0.4); for (let k = 0; k < 3; k++) add(g, B(1.2, 0.06, 0.9), '#3f7a45', -2 + k * 1.4, 0.2, 0.4 * k); }
    else { add(g, B(1.4, 3, 1.4), '#4f8fd8', -3, 1.5, -2); add(g, B(1.4, 0.15, 4.6), '#f2cf4a', -3, 1.6, 0.6).rotation.x = 0.55; add(g, B(4, 0.2, 4), '#e0703a', 3, 0.3, 0); add(g, new THREE.TorusGeometry(1.2, 0.12, 6, 20), '#6fb06a', 3, 1.5, -2); }
  },
  // 碧潭吊橋步道: the water at the back, the white suspension bridge across it
  bitan(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 6).rotateX(-Math.PI / 2), '#b8a890', 0, 0.05, 4);
    add(g, B(20, 0.1, 8), '#5a9ab8', 0, 0.05, -3);
    for (const x of [-8, 8]) { add(g, B(0.8, 6, 0.8), '#f4f4f2', x, 3, -6); }
    add(g, B(16, 0.25, 1.6), '#f4f4f2', 0, 2.2, -6);
    for (let k = 0; k <= 16; k++) { const x = -8 + k; const y = 2.4 + Math.pow((x / 8), 2) * 3.4; add(g, B(0.05, y - 2.2, 0.05), '#d8d8d4', x, 2.2 + (y - 2.2) / 2, -6.7); add(g, B(0.05, y - 2.2, 0.05), '#d8d8d4', x, 2.2 + (y - 2.2) / 2, -5.3); }
    board(g, ['碧潭'], -6, 2, 6.6, 2.2, 0.7, { bg: '#2f6a8a', fg: '#ffffff', w: 200, h: 60, font: 38 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', -6, 0.8, 6.6);
    if (opt === 'lights') for (let x = -8; x <= 8; x += 4) { add(g, C(0.06, 0.08, 3, 6), '#2f2b2c', x, 1.5, 1.2); const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff1c9' })); m.position.set(x, 3.1, 1.2); g.add(m); }
    else if (opt === 'swan') { add(g, B(6, 0.3, 2.4), '#a0764a', 3, 0.3, 0); for (const [x, c] of [[-3, '#f4f4f2'], [-0.5, '#f2b8c8'], [-5.5, '#f6e27a']]) { add(g, new THREE.SphereGeometry(0.9, 10, 8), c, x, 0.5, -2.4).scale.set(1, 0.6, 1.4); add(g, C(0.15, 0.18, 1.2, 8), c, x, 1.3, -1.5); add(g, new THREE.SphereGeometry(0.3, 8, 6), c, x, 2, -1.4); add(g, new THREE.ConeGeometry(0.1, 0.3, 6), '#f08a2a', x, 2, -1.05).rotation.x = Math.PI / 2; } }
    else { add(g, B(5, 0.3, 6), '#a0764a', 4, 0.35, -3); for (const [x, z] of [[1.6, -5.8], [6.4, -5.8], [1.6, -0.2], [6.4, -0.2]]) add(g, B(0.2, 1.1, 0.2), '#7a5a3e', x, 0.75, z); add(g, B(5, 0.1, 0.1), '#7a5a3e', 4, 1.3, -6); }
  },
  // 新店老街: a row of old two-storey shops (the same in all three)
  xdOld(g, opt) {
    add(g, B(16, 6, 5), '#d8c8a8', 0, 3, -4.5);
    add(g, B(16.4, 0.4, 5.4), '#6a5a4a', 0, 6.2, -4.5);
    for (const x of [-6, -2, 2, 6]) add(g, B(0.5, 3, 0.5), '#b8a888', x, 1.5, -1.6);
    add(g, B(16, 0.4, 1.2), '#b8a888', 0, 3.2, -1.6);
    for (const x of [-5, 0, 5]) add(g, B(2, 1.4, 0.1), glassMat(), x, 4.6, -1.95);
    add(g, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 2.5);
    if (opt === 'tea') { board(g, ['包種茶'], 0, 2.6, -1.2, 2.8, 0.7, { bg: '#3f6a4a', fg: '#f4ead2', w: 240, h: 60, font: 36 }); for (let k = 0; k < 5; k++) add(g, C(0.35, 0.35, 0.6, 10), '#8a6a4a', -2 + k, 0.3, 0); }
    else if (opt === 'snack') { board(g, ['古早味'], 0, 2.6, -1.2, 2.8, 0.7, { bg: '#e0b030', fg: '#7a2e22', w: 240, h: 60, font: 36 }); add(g, B(4, 1, 1.4), '#a0764a', 0, 0.5, 0.6); add(g, C(0.6, 0.5, 0.4, 12), '#3a3a3a', -1, 1.2, 0.6); }
    else { board(g, ['新店渡'], 0, 2.6, -1.2, 2.8, 0.7, { bg: '#2f4a6a', fg: '#ffffff', w: 240, h: 60, font: 36 }); add(g, new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#8a6a4a', 3, 0, 2).scale.set(2, 0.5, 0.8); }
  },
  // 和美山步道口
  hemei(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    const hill = add(g, new THREE.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#4a8a4a', 0, 0, -7); hill.scale.y = 0.8;
    if (opt === 'stairs') for (let k = 0; k < 8; k++) add(g, B(2.4, 0.3, 0.9), '#a0764a', 0, 0.15 + k * 0.45, 2 - k * 0.9);
    else if (opt === 'deck') { add(g, B(8, 0.4, 4), '#a0764a', 0, 2.5, -1); for (const x of [-3.6, 3.6]) add(g, B(0.3, 2.5, 0.3), '#7a5a3e', x, 1.25, 0.8); add(g, B(8, 0.1, 0.1), '#7a5a3e', 0, 3.4, 0.9); }
    else { add(g, B(4, 2.4, 2.6), '#c9a070', 0, 1.2, 1); add(g, B(4.4, 0.2, 3), '#5a7a3a', 0, 2.5, 1); add(g, new THREE.TorusGeometry(0.4, 0.06, 6, 14), '#2f2b2c', 2.6, 1, 2.4); add(g, C(0.03, 0.03, 0.8, 4), '#2f2b2c', 2.9, 0.6, 2.4).rotation.z = 0.6; }
    board(g, ['和美山步道'], 4, 1.8, 4.5, 3.2, 0.7, { bg: '#3f6a4a', fg: '#ffffff', w: 280, h: 56, font: 32 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', 4, 0.8, 4.5);
  },
  // 公館水岸廣場: the river at the back
  gongguan(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 10).rotateX(-Math.PI / 2), '#c9c2b4', 0, 0.05, 3);
    add(g, B(20, 0.1, 6), '#5a8ab0', 0, 0.05, -5);
    for (let k = 0; k < 3; k++) add(g, B(20, 0.3, 0.8), '#9a968c', 0, 0.15 + k * 0.3, -1.8 + k * 0.8);
    if (opt === 'deck') { add(g, B(12, 0.3, 4), '#a0764a', 0, 0.5, 2); for (const x of [-4, 0, 4]) add(g, B(1.6, 0.4, 0.5), '#7a5a3e', x, 0.9, 3.6); }
    else if (opt === 'music') { add(g, B(8, 0.8, 4), '#2f2b2c', 0, 0.4, 2); add(g, new THREE.SphereGeometry(4, 16, 8, 0, Math.PI, 0, Math.PI / 2), '#f4f4f2', 0, 0.8, 0.5).rotation.y = Math.PI; for (let k = 0; k < 3; k++) add(g, B(0.6, 1.2, 0.6), '#5a5a62', -2 + k * 2, 1.4, 2); }
    else { for (let k = 0; k < 6; k++) { const x = -6 + k * 1.4; for (const s2 of [-1, 1]) add(g, new THREE.TorusGeometry(0.35, 0.05, 6, 14), '#2f2b2c', x, 0.4, 3 + s2 * 0.45).rotation.y = Math.PI / 2; add(g, B(0.06, 0.06, 0.9), '#f2cf4a', x, 0.6, 3); } add(g, B(4, 2.6, 2.4), '#e8e2d4', 5, 1.3, 2.5); add(g, B(4.4, 0.2, 2.8), '#c0584a', 5, 2.7, 2.5); }
    board(g, ['公館水岸'], -6, 2, 7.4, 3, 0.7, { bg: '#2f6a8a', fg: '#ffffff', w: 256, h: 56, font: 34 });
    add(g, B(0.15, 1.8, 0.15), '#7a5a3e', -6, 0.9, 7.4);
  },
  // 自由廣場: the white arch at the back
  memorial(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#d8d4cc', 0, 0.05, 0);
    add(g, B(12, 7, 2), '#f4f4f2', 0, 3.5, -7);
    add(g, B(12.6, 0.8, 2.4), '#2f5a9a', 0, 7.4, -7);
    for (const x of [-4, 0, 4]) add(g, B(2.4, 4.6, 2.2), '#d8d4cc', x, 2.3, -7);
    if (opt === 'stage') { add(g, B(10, 1, 5), '#2f2b2c', 0, 0.5, -1); for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff6ad8', '#7af0ff', '#fff36a'][k % 3] })); m.position.set(-4 + k * 2, 4, -3.4); g.add(m); } for (const x of [-4.8, 4.8]) add(g, B(0.3, 4, 0.3), '#5a5a62', x, 2, -3.4); }
    else if (opt === 'flowers') { for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) add(g, new THREE.SphereGeometry(0.28, 6, 5), ['#e05a7a', '#f6cf2a', '#c27ab0', '#ffffff'][r], -8.5 + k * 1.3, 0.3, -2 + r * 1.6); }
    else { add(g, new THREE.PlaneGeometry(18, 10).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.07, 1); for (const [x, y, c] of [[-4, 6, '#e05a5a'], [2, 7.5, '#4f8fd8'], [6, 5.5, '#f2cf4a']]) { const k = add(g, B(1.2, 1.2, 0.05), c, x, y, 0); k.rotation.z = Math.PI / 4; } }
  },
  // 牯嶺街: shelves of old books along the lane
  guling(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 0);
    add(g, B(16, 4, 3), '#d8d0c0', 0, 2, -4.5);
    add(g, B(16.4, 0.3, 3.4), '#5a4a40', 0, 4.1, -4.5);
    if (opt === 'books') for (const x of [-5, 0, 5]) { add(g, B(3.4, 1.8, 0.8), '#7a5a3e', x, 0.9, -1.5); for (let k = 0; k < 6; k++) add(g, B(0.45, 0.6, 0.6), ['#c8a070', '#8a6a4a', '#e0d0b0', '#6a8aa0'][k % 4], x - 1.3 + k * 0.52, 1.5, -1.5); }
    else if (opt === 'theatre') { board(g, ['小劇場'], 0, 3, -2.9, 3, 0.8, { bg: '#2f2b2c', fg: '#ffd27a', w: 240, h: 64, font: 40 }); add(g, B(3, 2.4, 0.1), '#8a2a2a', 0, 1.2, -2.95); for (let k = 0; k < 6; k++) add(g, B(1, 0.4, 0.8), '#c83a2a', -3 + (k % 3) * 3, 0.2, 1 + Math.floor(k / 3) * 1.4); }
    else { board(g, ['黑膠唱片'], 0, 3, -2.9, 3, 0.7, { bg: '#2f2b2c', fg: '#ffffff', w: 240, h: 56, font: 34 }); for (let k = 0; k < 5; k++) add(g, C(0.5, 0.5, 0.03, 20), '#1a1a1a', -3 + k * 1.5, 1.6, -2.9).rotation.x = Math.PI / 2; add(g, B(2, 0.9, 1), '#a0764a', 0, 0.45, 0); }
  },
  // 大安森林公園: big trees all round
  forest(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    for (const [x, z] of [[-8, -6], [-4, -7], [4, -7], [8, -6], [-8, 6], [8, 6]]) { add(g, C(0.5, 0.6, 3.6, 8), '#5a4a3a', x, 1.8, z); add(g, new THREE.SphereGeometry(2.6, 10, 8), '#2f6a3f', x, 4.6, z); }
    if (opt === 'amphi') { add(g, B(8, 0.8, 4), '#c9c2b4', 0, 0.4, -2); add(g, new THREE.SphereGeometry(4.6, 16, 8, 0, Math.PI, 0, Math.PI / 2), '#f4f4f2', 0, 0.8, -3).rotation.y = Math.PI; for (let k = 0; k < 3; k++) add(g, B(12 - k * 2, 0.3, 0.8), '#9a968c', 0, 0.15, 2 + k * 1.2); }
    else if (opt === 'pond') { add(g, C(5, 5, 0.15, 24), '#4f7ab0', 0, 0.1, 0).scale.z = 0.6; for (const [x, z] of [[-2, -0.5], [1.5, 0.8], [3, -1]]) { add(g, new THREE.SphereGeometry(0.4, 8, 6), '#f4f4f2', x, 1.1, z).scale.set(0.8, 0.7, 1.2); add(g, C(0.03, 0.03, 0.8, 4), '#2a2a2a', x, 0.5, z); } }
    else { add(g, new THREE.PlaneGeometry(14, 10).rotateX(-Math.PI / 2), '#9ccf72', 0, 0.07, 0); [['#e05a5a', -3, 1], ['#4f8fd8', 3, -1]].forEach(([c, x, z]) => add(g, B(2.6, 0.04, 2), c, x, 0.1, z)); }
    board(g, ['大安森林公園'], 0, 2.2, 7.4, 4.4, 0.8, { bg: '#2f6a3f', fg: '#ffffff', w: 340, h: 56, font: 32 });
    add(g, B(0.15, 1.8, 0.15), '#7a5a3e', 0, 0.9, 7.4);
  },
  // 永康街口
  yongkang(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#c9c2b4', 0, 0.05, 0);
    add(g, B(16, 4, 4), '#e8e2d4', 0, 2, -4);
    add(g, B(16.4, 0.3, 4.4), '#4a4a50', 0, 4.1, -4);
    if (opt === 'ice') { board(g, ['芒果冰'], 0, 3, -1.9, 2.6, 0.7, { bg: '#f2b030', fg: '#ffffff', w: 220, h: 60, font: 38 }); for (const x of [-4, 0, 4]) { add(g, C(0.7, 0.7, 0.08, 12), '#e8e2d4', x, 0.8, 1.5); add(g, new THREE.SphereGeometry(0.35, 8, 6), '#f6b02a', x, 1.05, 1.5); } }
    else if (opt === 'dumpling') { board(g, ['小籠包'], 0, 3, -1.9, 2.6, 0.7, { bg: '#c83a2a', fg: '#ffffff', w: 220, h: 60, font: 38 }); for (let k = 0; k < 4; k++) add(g, C(0.6, 0.6, 0.35, 12), '#c9a46a', -1.5 + k, 0.4 + (k % 2) * 0.35, 0); }
    else { board(g, ['茶館'], 0, 3, -1.9, 2.2, 0.7, { bg: '#3f6a4a', fg: '#f4ead2', w: 200, h: 60, font: 38 }); add(g, B(3, 0.4, 2), '#c8b070', 0, 0.2, 1.5); add(g, C(0.18, 0.14, 0.24, 8), '#c9a46a', 0, 0.55, 1.5); }
  },
  // 師大夜市廣場
  shida(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#a8a29a', 0, 0.05, 0);
    board(g, ['師大夜市'], 0, 4.6, 5.2, 3.4, 0.8, { bg: '#2f2b2c', fg: '#ffd27a', w: 280, h: 64, font: 38 });
    add(g, B(0.2, 4.2, 0.2), '#5a5a5a', 0, 2.1, 5.2);
    if (opt === 'stalls') { [['#e0703a', -5], ['#4f8fd8', 0], ['#6fb06a', 5]].forEach(([c, x]) => { add(g, B(3.6, 1.1, 2), '#a0764a', x, 0.55, -3); add(g, B(4, 0.15, 2.6), c, x, 2.6, -3); }); for (let k = -6; k <= 6; k += 2) add(g, new THREE.SphereGeometry(0.4, 8, 6), '#d8302a', k, 3.6, -0.6).scale.y = 1.3; }
    else if (opt === 'clothes') { for (const x of [-5, 0, 5]) { add(g, B(4, 3, 3), '#e8e2d4', x, 1.5, -4); add(g, B(1.4, 2, 0.1), glassMat(), x, 1.2, -2.45); for (let k = 0; k < 3; k++) add(g, B(0.5, 0.8, 0.05), ['#e05a7a', '#4f8fd8', '#f2cf4a'][k], x - 0.7 + k * 0.7, 1.4, -2.3); } }
    else { add(g, B(14, 0.15, 5), '#4a6a8a', 0, 3.2, -0.5); for (const x of [-4, 0, 4]) { add(g, B(2.4, 0.1, 1), '#e8e2d4', x, 0.8, 0); for (const s2 of [-1, 1]) add(g, B(2.4, 0.4, 0.3), '#a0764a', x, 0.22, s2 * 0.9); } }
  },
  // ---- 永和線的支線 (James 2026-12-05): 景美、木柵、深坑 ----
  // 景美溪河濱步道: the creek at the back, the 景美橋 arch over it
  jmRiver(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 6).rotateX(-Math.PI / 2), '#a9c487', 0, 0.05, 4);
    add(g, B(20, 0.1, 8), '#6a9ab0', 0, 0.05, -3);
    add(g, B(20, 0.5, 2.2), '#b8b2a6', 0, 4.2, -6);
    for (const x of [-9, 9]) add(g, B(1, 4.2, 2.2), '#9a968c', x, 2.1, -6);
    add(g, B(20, 0.6, 0.2), '#c83a2a', 0, 4.9, -5);
    board(g, ['景美溪'], -6, 2, 6.6, 2.4, 0.7, { bg: '#3f6a4a', fg: '#ffffff', w: 200, h: 60, font: 38 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', -6, 0.8, 6.6);
    if (opt === 'egret') { add(g, B(6, 0.3, 3), '#a0764a', 0, 0.6, 1.5); for (const x of [-2.6, 2.6]) add(g, B(0.2, 1, 0.2), '#7a5a3e', x, 1.2, 0.2); add(g, B(6, 0.1, 0.1), '#7a5a3e', 0, 1.7, 0.2); for (const [x, z] of [[-4, -3], [2, -2], [5, -4]]) { add(g, new THREE.SphereGeometry(0.4, 8, 6), '#f4f4f2', x, 1.1, z).scale.set(0.8, 0.7, 1.3); add(g, C(0.03, 0.03, 0.9, 4), '#e0b030', x, 0.5, z); } }
    else if (opt === 'bike') { add(g, B(4, 2.6, 2.4), '#e8e2d4', 5, 1.3, 2.5); add(g, B(4.4, 0.2, 2.8), '#4f8a3a', 5, 2.7, 2.5); for (let k = 0; k < 4; k++) { const x = -6 + k * 1.5; for (const s2 of [-1, 1]) add(g, new THREE.TorusGeometry(0.35, 0.05, 6, 14), '#2f2b2c', x, 0.4, 3 + s2 * 0.45).rotation.y = Math.PI / 2; add(g, B(0.06, 0.06, 0.9), '#f2cf4a', x, 0.6, 3); } }
    else { add(g, B(5, 0.3, 6), '#a0764a', 4, 0.35, -3); for (const [x, z] of [[1.6, -5.8], [6.4, -5.8], [1.6, -0.2], [6.4, -0.2]]) add(g, B(0.2, 1.1, 0.2), '#7a5a3e', x, 0.75, z); add(g, B(5, 0.1, 0.1), '#7a5a3e', 4, 1.3, -6); }
  },
  // 景美夜市: a lantern gate over the street
  jmNight(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#a8a29a', 0, 0.05, 0);
    for (const x of [-7, 7]) add(g, B(0.5, 5, 0.5), '#c83a2a', x, 2.5, 5);
    add(g, B(15, 1, 0.5), '#c83a2a', 0, 5.2, 5);
    board(g, ['景美夜市'], 0, 5.2, 5.3, 4, 0.8, { bg: '#c83a2a', fg: '#ffe6a0', w: 300, h: 60, font: 38 });
    const lamp = (x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff7a4a' })); m.position.set(x, y, z); m.scale.y = 1.3; g.add(m); };
    if (opt === 'stalls') [['#e0703a', -5], ['#d8a020', 0], ['#4f8a3a', 5]].forEach(([c, x]) => { add(g, B(3.6, 1, 2), '#a0764a', x, 0.5, -2); add(g, B(4, 0.15, 2.6), c, x, 2.6, -2); for (const s2 of [-1, 1]) add(g, B(0.1, 2.6, 0.1), '#5a5a5a', x + s2 * 1.8, 1.3, -1); for (let k = 0; k < 3; k++) add(g, C(0.3, 0.25, 0.2, 10), '#f4ecd8', x - 1 + k, 1.1, -2); });
    else if (opt === 'games') { add(g, B(4, 0.8, 2.6), '#4f8fd8', -4, 0.4, -2); add(g, B(3.6, 0.1, 2.2), '#7ab0e0', -4, 0.85, -2); for (let k = 0; k < 3; k++) add(g, new THREE.SphereGeometry(0.15, 6, 5), '#f08a2a', -5 + k, 0.9, -2); add(g, B(4, 2.4, 0.4), '#e0b030', 3, 1.2, -3); for (let k = 0; k < 6; k++) add(g, C(0.1, 0.1, 0.5, 6), '#c83a2a', 1.5 + (k % 3), 0.25, -1 + Math.floor(k / 3)); }
    else for (let k = 0; k < 7; k++) { lamp(-6 + k * 2, 3.4, -1); lamp(-6 + k * 2, 3.4, 2); }
    for (let k = 0; k < 5; k++) lamp(-6 + k * 3, 4.4, 5);
  },
  // 仙跡岩: the hill, a big grey rock with a footprint
  xianji(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#7fae62', 0, 0.05, 0);
    const hill = add(g, new THREE.SphereGeometry(7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#4a8a4a', 0, 0, -7); hill.scale.y = 0.85;
    board(g, ['仙跡岩'], 5, 1.8, 4.5, 2.6, 0.7, { bg: '#3f6a4a', fg: '#ffffff', w: 220, h: 56, font: 34 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', 5, 0.8, 4.5);
    if (opt === 'stairs') for (let k = 0; k < 8; k++) add(g, B(2.4, 0.3, 0.9), '#9a968c', 0, 0.15 + k * 0.45, 2 - k * 0.9);
    else if (opt === 'rock') { const r = add(g, new THREE.SphereGeometry(2.4, 10, 8), '#8a8a84', 0, 1, 0); r.scale.set(1.4, 0.6, 1); add(g, B(0.5, 0.05, 1.1), '#5a5a54', 0.6, 2.45, 0.2).rotation.y = 0.3; }
    else { add(g, B(4.4, 0.2, 4.4), '#8a3a2a', 0, 3.2, 0).rotation.y = Math.PI / 4; add(g, new THREE.ConeGeometry(3.4, 1.4, 4), '#8a3a2a', 0, 4, 0).rotation.y = Math.PI / 4; for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) add(g, B(0.25, 3.1, 0.25), '#7a5a3e', x, 1.55, z); add(g, B(2.4, 0.5, 0.8), '#a0764a', 0, 0.25, 0); }
  },
  // 動物園前廣場: the gate at the back, the panda in the middle
  zoo(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#c9c2b4', 0, 0.05, 0);
    for (const x of [-7, 7]) add(g, B(1.2, 4.6, 1.2), '#5a8a4a', x, 2.3, -6.5);
    add(g, B(15.4, 1.2, 1.2), '#5a8a4a', 0, 5, -6.5);
    board(g, ['動物園'], 0, 5, -5.85, 3.6, 0.9, { bg: '#5a8a4a', fg: '#ffffff', w: 260, h: 64, font: 42 });
    for (const [x, z] of [[-8, 5], [8, 5]]) { add(g, C(0.4, 0.5, 3, 8), '#6b5040', x, 1.5, z); add(g, new THREE.SphereGeometry(2.2, 10, 8), '#3f7a45', x, 4, z); }
    if (opt === 'panda') { add(g, new THREE.SphereGeometry(1.8, 14, 10), '#f4f4f2', 0, 1.8, 0); add(g, new THREE.SphereGeometry(1.2, 14, 10), '#f4f4f2', 0, 3.9, 0.3); for (const s2 of [-1, 1]) { add(g, new THREE.SphereGeometry(0.4, 8, 6), '#2a2a2a', s2 * 0.9, 4.9, 0.2); add(g, new THREE.SphereGeometry(0.28, 8, 6), '#2a2a2a', s2 * 0.45, 4, 1.35).scale.set(1, 1.3, 0.5); add(g, new THREE.SphereGeometry(0.55, 8, 6), '#2a2a2a', s2 * 1.6, 2.2, 0.6); } add(g, B(1.2, 0.15, 4), '#f2cf4a', 2.6, 1.2, 2.2).rotation.x = 0.5; }
    else if (opt === 'gondola') { add(g, B(5, 3, 3), '#e8e2d4', -4, 1.5, -2); add(g, B(5.4, 0.3, 3.4), '#2f6a8a', -4, 3.15, -2); add(g, C(0.04, 0.04, 22, 4), '#3a3a3a', 0, 7, -2).rotation.z = Math.PI / 2 - 0.25; for (const [x, y, c] of [[2, 6.5, '#e05a5a'], [6, 7.5, '#4f8fd8']]) { add(g, B(1.4, 1.4, 1.4), c, x, y, -2); add(g, B(0.1, 0.8, 0.1), '#3a3a3a', x, y + 1.1, -2); } }
    else { add(g, new THREE.PlaneGeometry(14, 8).rotateX(-Math.PI / 2), '#9ccf72', 0, 0.07, 1); [['#e05a5a', -3, 1], ['#f2cf4a', 3, 0]].forEach(([c, x, z]) => add(g, B(2.6, 0.04, 2), c, x, 0.1, z)); add(g, C(0.3, 0.3, 0.3, 10), '#a0764a', -3, 0.25, 1); }
  },
  // 政大河堤: the levee path, the creek beyond
  nccu(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 8).rotateX(-Math.PI / 2), '#9ccf72', 0, 0.05, 3);
    add(g, B(20, 0.1, 6), '#6a9ab0', 0, 0.05, -4);
    add(g, B(20, 0.08, 2.4), '#c0584a', 0, 0.1, 1);
    board(g, ['政大河堤'], 6, 1.8, 6, 2.8, 0.7, { bg: '#7a2e22', fg: '#ffffff', w: 240, h: 56, font: 34 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', 6, 0.8, 6);
    if (opt === 'run') for (let k = 0; k < 4; k++) add(g, B(20, 0.02, 0.06), '#ffffff', 0, 0.16, 0 + k * 0.6);
    else if (opt === 'dogs') { add(g, B(3, 2, 2.4), '#c9a070', -4, 1, 4); add(g, new THREE.ConeGeometry(2.3, 1.2, 4), '#7a2e22', -4, 2.6, 4).rotation.y = Math.PI / 4; for (const x of [0, 2]) add(g, C(0.4, 0.4, 0.2, 10), '#4f8fd8', x, 0.1, 4.5); }
    else for (const x of [-6, -1, 4]) { add(g, B(2.6, 0.15, 0.7), '#a0764a', x, 0.6, 4); add(g, B(2.6, 0.7, 0.12), '#a0764a', x, 0.95, 4.35); for (const s2 of [-1, 1]) add(g, B(0.12, 0.6, 0.6), '#5a5a5a', x + s2 * 1.1, 0.3, 4); }
  },
  // 木柵市場口: the market hall
  mzMarket(g, opt) {
    add(g, new THREE.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), '#b8b2a6', 0, 0.05, 0);
    add(g, B(16, 4.5, 4), '#d8d0c0', 0, 2.25, -4);
    add(g, B(16.4, 0.4, 4.4), '#4a6a4a', 0, 4.6, -4);
    board(g, ['木柵市場'], 0, 3.6, -1.9, 3.4, 0.8, { bg: '#4a6a4a', fg: '#ffffff', w: 280, h: 64, font: 40 });
    if (opt === 'tea') { board(g, ['鐵觀音'], -4, 1.6, 0.2, 2.2, 0.6, { bg: '#5a3a28', fg: '#f4ead2', w: 200, h: 56, font: 36 }); for (let k = 0; k < 5; k++) add(g, C(0.35, 0.35, 0.7, 10), '#8a6a4a', -1 + k * 0.9, 0.35, 0.5); }
    else if (opt === 'snack') { add(g, B(4, 1, 1.6), '#a0764a', 0, 0.5, 0.6); add(g, C(0.7, 0.6, 0.5, 12), '#3a3a3a', -1, 1.25, 0.6); add(g, C(0.7, 0.6, 0.5, 12), '#3a3a3a', 1, 1.25, 0.6); for (const x of [-4, 4]) { add(g, C(0.6, 0.6, 0.08, 12), '#e8e2d4', x, 0.8, 3); for (const s2 of [-1, 1]) add(g, C(0.25, 0.25, 0.45, 8), '#c83a2a', x + s2, 0.22, 3); } }
    else for (let k = 0; k < 10; k++) add(g, new THREE.SphereGeometry(0.35, 6, 5), ['#e05a7a', '#f6cf2a', '#c27ab0', '#ffffff', '#e0703a'][k % 5], -4 + k * 0.9, 0.9, 0.5);
  },
  // 深坑老街牌樓: a red-brick arch over the old street
  skOld(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 14).rotateX(-Math.PI / 2), '#b7735c', 0, 0.05, 0);
    for (const x of [-6, 6]) add(g, B(1.4, 5.4, 1.4), '#a8553f', x, 2.7, 5);
    add(g, B(14, 1.4, 1.6), '#a8553f', 0, 6, 5);
    add(g, B(14.6, 0.4, 2), '#5a3a28', 0, 6.9, 5);
    board(g, ['深坑老街'], 0, 6, 5.85, 4.2, 0.9, { bg: '#5a3a28', fg: '#ffe6a0', w: 320, h: 64, font: 40 });
    for (const x of [-6, 0, 6]) { add(g, B(5, 5, 4), '#c08060', x, 2.5, -4.5); add(g, B(5.4, 0.4, 4.4), '#7a3f2f', x, 5.2, -4.5); add(g, B(1.6, 1.2, 0.1), glassMat(), x, 3.6, -2.45); }
    if (opt === 'tofu') { add(g, B(4, 1, 1.6), '#a0764a', 2, 0.5, 0); add(g, B(3, 0.1, 1), '#2a2a2a', 2, 1.05, 0); for (let k = 0; k < 6; k++) add(g, B(0.4, 0.12, 0.4), '#e8c890', 1 + k * 0.4, 1.15, 0); board(g, ['豆腐'], 2, 2.2, 0.8, 1.6, 0.6, { bg: '#f4ead2', fg: '#7a2e22', w: 160, h: 56, font: 38 }); }
    else if (opt === 'brick') for (const x of [-6, 0, 6]) for (const s2 of [-1, 1]) add(g, B(0.5, 3, 0.5), '#b7735c', x + s2 * 2, 1.5, -2.2);
    else { add(g, C(0.9, 1.2, 5, 10), '#5a4a3a', -3, 2.5, 1); add(g, new THREE.SphereGeometry(4, 12, 10), '#3f7a45', -3, 6.5, 1).scale.y = 0.7; for (const a of [0, 1.6, 3.2, 4.8]) add(g, B(1.4, 0.4, 0.5), '#a0764a', -3 + Math.cos(a) * 2, 0.2, 1 + Math.sin(a) * 2).rotation.y = a; }
  },
  // 永安居: a 三合院 with swallow-tail roofs round a yard
  yonganju(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 16).rotateX(-Math.PI / 2), '#c9b89a', 0, 0.05, 0);
    add(g, B(12, 3.6, 3.6), '#c86a4a', 0, 1.8, -6);
    add(g, B(12.8, 0.4, 4.2), '#5a3a28', 0, 3.8, -6);
    for (const s2 of [-1, 1]) { add(g, B(3.4, 3.2, 8), '#c86a4a', s2 * 7.5, 1.6, -1); add(g, B(3.8, 0.4, 8.4), '#5a3a28', s2 * 7.5, 3.4, -1); add(g, new THREE.ConeGeometry(0.4, 1.4, 4), '#5a3a28', s2 * 6.6, 4.4, -6).rotation.z = s2 * 0.8; }
    add(g, B(2, 2.4, 0.1), '#7a2e22', 0, 1.2, -4.15);
    board(g, ['永安居'], 0, 3, -4.1, 2.4, 0.6, { bg: '#2f2b2c', fg: '#ffd27a', w: 200, h: 52, font: 34 });
    if (opt === 'yard') for (let k = 0; k < 4; k++) add(g, B(2.6, 0.05, 2.6), '#e0c060', -4 + k * 2.8, 0.1, 2);
    else if (opt === 'tea') { add(g, B(3, 0.8, 1.6), '#7a5a3e', 0, 0.4, 1); for (let k = 0; k < 3; k++) add(g, C(0.12, 0.1, 0.2, 8), '#f4ecd8', -0.6 + k * 0.6, 0.9, 1); for (const s2 of [-1, 1]) add(g, B(1.2, 0.5, 1.2), '#a0764a', s2 * 2.4, 0.25, 1); }
    else { add(g, C(1, 1, 1.2, 12), '#8a6a4a', -3, 0.6, 1); add(g, B(1.8, 1.4, 1), '#a0764a', 3, 0.7, 1); add(g, C(0.6, 0.6, 0.1, 12), '#7a5a3e', 3, 1.5, 1).rotation.x = Math.PI / 2; }
  },
  // 景美溪上游: clear water, bamboo
  skRiver(g, opt) {
    add(g, new THREE.PlaneGeometry(20, 6).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 4);
    add(g, B(20, 0.1, 8), '#7ab8c8', 0, 0.05, -3);
    for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.6, 8, 6), '#9a968c', -7 + k * 3.4, 0.15, -2 - (k % 2)).scale.y = 0.4;
    board(g, ['景美溪上游'], 6, 1.8, 6.6, 3.2, 0.7, { bg: '#3f6a4a', fg: '#ffffff', w: 280, h: 56, font: 32 });
    add(g, B(0.15, 1.6, 0.15), '#7a5a3e', 6, 0.8, 6.6);
    if (opt === 'steps') for (let k = 0; k < 4; k++) add(g, B(10, 0.3, 0.8), '#b8b2a6', 0, 0.15 + (3 - k) * 0.25, 0.4 - k * 0.8);
    else if (opt === 'bamboo') for (let k = 0; k < 12; k++) add(g, C(0.12, 0.14, 6, 6), '#6a9a4a', -8 + k * 1.4, 3, 5 + (k % 2) * 1.2).rotation.z = (k % 3 - 1) * 0.08;
    else { for (const x of [-7, 7]) add(g, B(0.4, 3, 0.4), '#7a5a3e', x, 1.5, -3); add(g, B(14, 0.15, 1.2), '#a0764a', 0, 1.4, -3); for (const s2 of [-1, 1]) add(g, B(14, 0.05, 0.05), '#5a5a5a', 0, 2.4, -3 + s2 * 0.55); for (let x = -6; x <= 6; x += 3) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff1c9' })); m.position.set(x, 2.6, -3); g.add(m); } }
  },
  // 動物之家: the house at the back, the yard in front; level 2 adds the clinic wing, level 3 the
  // adoption corner (the animals themselves are shelter.js's)
  shelter(g, opt, level = 1) {
    const wall = { wood: '#c9a46a', brick: '#b8553a', garden: '#f4f2ec' }[opt] || '#c9a46a';
    const roof = { wood: '#7a5a3e', brick: '#7a2e22', garden: glassMat() }[opt] || '#7a5a3e';
    add(g, B(12, 3.6, 4), wall, 0, 1.8, -5);
    const rf = add(g, B(12.6, 0.3, 4.8), roof, 0, 3.8, -5);
    rf.rotation.x = -0.12;
    add(g, B(2, 2.6, 0.1), '#5a4a40', 0, 1.3, -2.95);
    board(g, ['動物之家'], 0, 3.2, -2.9, 3.4, 0.7, { bg: '#f6efe0', fg: '#7a3f2f', w: 256, h: 54, font: 32 });
    for (const x of [-4, 4]) add(g, B(1.8, 1.2, 0.1), glassMat(), x, 2, -2.95);
    if (opt === 'garden') for (let k = 0; k < 24; k++) add(g, new THREE.SphereGeometry(0.22, 6, 5), ['#f6cf2a', '#e58fa6', '#c27ab0', '#ffffff'][k % 4], -9 + (k % 12) * 1.6, 0.25, k < 12 ? -1.8 : 6.8);
    add(g, new THREE.PlaneGeometry(18, 9).rotateX(-Math.PI / 2), '#8fbf6a', 0, 0.05, 2);
    // the kennels and a cat tower along one side
    for (const z of [-0.5, 2.5]) { add(g, B(1.8, 1.4, 1.8), opt === 'brick' ? '#c98a5a' : '#a0764a', -8, 0.7, z); add(g, new THREE.ConeGeometry(1.5, 0.9, 4), '#7a3f2f', -8, 1.85, z).rotation.y = Math.PI / 4; }
    for (const [h, z] of [[1, 5], [1.8, 5.8], [2.6, 5]]) add(g, B(1.2, 0.2, 1.2), '#d9b48a', -8, h, z);
    add(g, C(0.15, 0.15, 2.6), '#d9c39a', -8, 1.3, 5.4);
    for (const x of [-3, 0, 3]) { add(g, C(0.4, 0.32, 0.22, 12), '#e9e2cf', x, 0.12, 0); add(g, C(0.32, 0.32, 0.04, 12), '#c98a3a', x, 0.24, 0); }
    if (level >= 2) {
      add(g, B(5, 3, 4), '#f4f2ec', 8, 1.5, -5);
      add(g, B(5.4, 0.3, 4.4), '#4f8a6a', 8, 3.1, -5);
      board(g, ['🐾 醫療站'], 8, 2.4, -2.95, 2.8, 0.6, { bg: '#4f8a6a', fg: '#ffffff', w: 256, h: 54, font: 30 });
      add(g, B(1.4, 2.2, 0.1), glassMat(), 8, 1.1, -2.95);
    }
    if (level >= 3) {
      for (let k = 0; k < 7; k++) add(g, B(0.12, 0.9, 0.12), '#f4f2ec', 4 + k, 0.45, 3);
      for (let k = 1; k < 6; k++) add(g, B(0.12, 0.9, 0.12), '#f4f2ec', 3.6, 0.45, 3 + k * 0.6);
      add(g, B(6, 0.08, 0.08), '#f4f2ec', 7, 0.8, 3);
      add(g, B(0.15, 2, 0.15), '#7a5a3e', 4.5, 1, 6.6);
      board(g, ['認養廣場', '帶牠回家吧'], 4.5, 2.2, 6.65, 2.4, 1, { bg: '#fff4d6', fg: '#7a3f2f', w: 256, h: 110, font: 30 });
      add(g, B(2.6, 0.2, 0.8), '#a0764a', 8, 0.75, 6);
      for (const x of [7, 9]) add(g, B(0.2, 0.75, 0.7), '#5a4a40', x, 0.37, 6);
    }
  },
  bank(g, opt) {
    const wall = { brick: '#b8603f', glass: '#e8ecee', piggy: '#f6efe2' }[opt] || '#b8603f';
    add(g, B(13, 6, 8), wall, 0, 3, -1.6);
    add(g, B(13.4, 0.5, 8.4), opt === 'glass' ? '#5a6068' : '#f1ebe0', 0, 6.25, -1.6);
    board(g, ['阿咪銀行'], 0, 5, 2.45, 7, 1.3, opt === 'brick' ? { bg: '#f1ebe0', fg: '#7a2e22', w: 380, h: 70, font: 44 } : opt === 'glass' ? { bg: '#2f4a6a', fg: '#ffffff', w: 380, h: 70, font: 44 } : { bg: '#e58fa6', fg: '#ffffff', w: 380, h: 70, font: 44 });
    if (opt === 'glass') add(g, B(11, 3.6, 0.1), glassMat(), 0, 2, 2.42);
    else {
      add(g, B(2.2, 3.4, 0.1), '#5a4a40', 0, 1.7, 2.42);
      for (const x of [-4, 4]) add(g, B(2.4, 2.2, 0.1), glassMat(), x, 2.2, 2.42);
    }
    if (opt === 'brick') for (const x of [-5.8, -2, 2, 5.8]) add(g, C(0.35, 0.4, 4.2, 12), '#f4f1ea', x, 2.1, 2.9);
    if (opt === 'piggy') {
      // a big 招財貓 money box on the roof
      add(g, new THREE.SphereGeometry(1.6, 14, 10), '#ffffff', 0, 7.9, -1.6);
      add(g, new THREE.SphereGeometry(1.1, 14, 10), '#ffffff', 0, 9.8, -1.4);
      for (const x of [-0.6, 0.6]) add(g, new THREE.ConeGeometry(0.35, 0.6, 4), '#ffffff', x, 10.9, -1.4);
      add(g, B(0.9, 0.15, 0.1), '#2f2b2c', 0, 8.6, -0.05);
      add(g, new THREE.SphereGeometry(0.25, 8, 6), '#f2c230', 0, 9, -0.1);
      add(g, B(0.4, 1.1, 0.4), '#ffffff', 1.4, 9.6, -1);
    }
    // a little ATM by the door
    add(g, B(0.9, 1.7, 0.6), '#8a9096', 5.2, 0.85, 3.1);
    add(g, B(0.6, 0.4, 0.05), '#4f8ab0', 5.2, 1.3, 3.42);
  },
  gold(g, opt) {
    const wall = { old: '#b8302a', vault: '#9a958c', boutique: '#f4f1ea' }[opt] || '#b8302a';
    const trim = { old: '#e8b931', vault: '#5a5650', boutique: '#d8a93a' }[opt] || '#e8b931';
    add(g, B(13, 6.5, 8), wall, 0, 3.25, -1.6);
    add(g, B(13.3, 0.4, 8.3), trim, 0, 6.7, -1.6);
    board(g, ['貓貓金鋪'], 0, 5.2, 2.45, 7.6, 1.4, opt === 'old' ? { bg: '#b8302a', fg: '#f6d25a', w: 380, h: 70, font: 44 } : opt === 'vault' ? { bg: '#3a3835', fg: '#f2c230', w: 380, h: 70, font: 44 } : { bg: '#ffffff', fg: '#b8892a', w: 380, h: 70, font: 44 });
    if (opt === 'vault') {
      // the big round vault door, with a paw on it
      const door = add(g, C(1.7, 1.7, 0.3, 24), '#c9a13a', -3.2, 2, 2.5);
      door.rotation.x = Math.PI / 2;
      const hub = add(g, C(0.45, 0.45, 0.4, 16), '#8a6a1a', -3.2, 2, 2.6);
      hub.rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) { const sp = add(g, B(0.12, 1.6, 0.12), '#8a6a1a', -3.2, 2, 2.72); sp.rotation.z = (k * Math.PI) / 4; }
      add(g, B(1.8, 3.2, 0.1), '#4a4640', 2.8, 1.6, 2.42);
      for (const x of [-6.2, 6.2]) add(g, B(0.5, 6.5, 0.5), '#6a665e', x, 3.25, 2.4);
    } else {
      add(g, B(5, 3, 0.1), glassMat(), -3.2, 2, 2.42);
      add(g, B(1.8, 3.2, 0.1), opt === 'old' ? '#5a2a20' : '#d9c9a0', 2.8, 1.6, 2.42);
      // a glass counter of gold in the window
      add(g, B(4.6, 0.9, 0.8), opt === 'old' ? '#6a3a2a' : '#ffffff', -3.2, 0.45, 1.9);
      for (let k = 0; k < 5; k++) add(g, B(0.5, 0.25, 0.3), '#f2c230', -4.8 + k * 0.8, 1.05, 1.9);
      for (const x of [-6.35, 6.35]) add(g, B(0.3, 6.5, 0.3), trim, x, 3.25, 2.45);
    }
    if (opt === 'old') {
      // the tall sign hung out over the pavement
      add(g, B(0.12, 0.12, 1.4), '#2f2b2c', 6.2, 5.4, 3);
      board(g, ['金', '銀'], 6.2, 4.2, 3.65, 0.9, 2.2, { bg: '#b8302a', fg: '#f6d25a', w: 80, h: 200, font: 60 });
      board(g, ['金', '銀'], 6.2, 4.2, 3.63, 0.9, 2.2, { bg: '#b8302a', fg: '#f6d25a', w: 80, h: 200, font: 60 }).rotation.y = Math.PI;
    }
    if (opt === 'boutique') for (const x of [-5.4, -1]) add(g, new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshLambertMaterial({ color: '#fff6d0', emissive: '#806a20' }), x, 3.7, 2.6);
    // a gold bar on a little stand by the door, for luck
    add(g, B(0.7, 0.8, 0.7), '#3a3835', 4.6, 0.4, 3.2);
    add(g, B(0.6, 0.22, 0.32), '#f2c230', 4.6, 0.92, 3.2);
  },
  shop(g, opt) {
    const s = SHOP_POOL[opt] || Object.values(SHOP_POOL)[0];
    add(g, B(12, 6.5, 8), '#f1ebe0', 0, 3.25, -1.6);
    add(g, B(12.3, 0.4, 8.3), '#7a6a5a', 0, 6.7, -1.6);
    add(g, B(4.6, 3, 0.1), glassMat(), -3.2, 2, 2.42);
    add(g, B(1.8, 3.2, 0.1), '#7a5a3e', 2.6, 1.6, 2.42);
    for (let k = 0; k < 6; k++) { const a = add(g, B(2, 0.12, 2), k % 2 ? '#f4f2ec' : s.color, -5 + k * 2, 3.9, 3.2); a.rotation.x = -0.32; }
    board(g, [s.name], 0, 5.3, 2.45, 7.6, 1.4, { bg: s.color, fg: '#ffffff', w: 380, h: 70, font: 40 });
    // something in the window, in the shop's own colours (James 2026-12-06: six shops now)
    const WIN = { civicDouhua: ['#f4ecd8', '#6a4a2a', '#b8504a'], civicEggcake: ['#e8b04a', '#d8a050', '#7a4a2a'], civicJuice: ['#f2a050', '#e04a4a', '#9ac85a'] };
    for (let k = 0; k < 3; k++) add(g, new THREE.SphereGeometry(0.35, 8, 6), (WIN[opt] || ['#e8b04a', '#c98a4a', '#e58fa6'])[k], -4.4 + k * 1.2, 1.2, 1.9);
    add(g, B(4.4, 0.8, 0.8), '#a0764a', -3.2, 0.4, 1.9);
  },
};

// the ground a built lot stands on, in the district's style; small lamps by the kerb and a plaque
function dressing(g, lot, st) {
  const pave = add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), st.pave, 0, 0.035, 0);
  pave.castShadow = false;
  for (let k = 1; k < lot.w / 2; k++) add(g, new THREE.PlaneGeometry(0.08, lot.d).rotateX(-Math.PI / 2), st.line, -lot.w / 2 + k * 2, 0.04, 0).castShadow = false;
  if (lot.id !== 'lamp') for (const s of [-1, 1]) styleLamp(g, st, s * (lot.w / 2 - 0.6), lot.d / 2 - 0.6, 3);
  add(g, B(1.2, 0.7, 0.4), '#9a9a92', -lot.w / 2 + 1.6, 0.35, lot.d / 2 - 0.5);
  board(g, ['捐贈', '林慢慢'], -lot.w / 2 + 1.6, 0.42, lot.d / 2 - 0.29, 1.0, 0.5, { bg: '#d9c9a0', fg: '#4a3a2a', w: 160, h: 80, font: 30 });
}
function mrtGround(g, lot, theme) {
  const T = MRT_THEMES[theme] || MRT_THEMES.cat;
  add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), T.floor, 0, 0.035, 0).castShadow = false;
  add(g, B(1.2, 0.7, 0.4), '#9a9a92', -lot.w / 2 + 0.9, 0.35, lot.d / 2 - 0.35);
  board(g, ['捐贈', '林慢慢'], -lot.w / 2 + 0.9, 0.42, lot.d / 2 - 0.14, 1.0, 0.5, { bg: '#d9c9a0', fg: '#4a3a2a', w: 160, h: 80, font: 30 });
}
export function bare(g) {
  const flat = [];
  g.traverse((o) => { if (o.isMesh && o.geometry?.type === 'PlaneGeometry' && !o.material?.map) flat.push(o); });
  for (const o of flat) o.parent.remove(o);
  return g;
}
export function modelOf(lotId, opt, styleKey = 'brick', withGround = true) {
  const lot = LOT[lotId];
  const g = new THREE.Group();
  // (a 捷運 entrance: styleKey is the station theme, not a street style)
  if (lot.kind === 'mrt') { if (withGround) mrtGround(g, lot, styleKey); buildEntrance(g, opt, { station: lot.station, theme: MRT_THEMES[styleKey] ? styleKey : 'cat' }); return g; }
  if (withGround) dressing(g, lot, STREET_STYLES[styleKey] || STREET_STYLES.brick);
  BUILD[lot.kind || lot.id](g, opt);
  return g;
}
// a little sample of a street style for its thumbnail: paving, a lamp, a bench, a tree
function styleSample(key) {
  const st = STREET_STYLES[key];
  const g = new THREE.Group();
  add(g, B(6, 0.1, 4), st.pave, 0, 0.05, 0);
  for (let k = -2; k <= 2; k++) add(g, B(0.06, 0.02, 4), st.line, k * 1.2, 0.11, 0);
  styleLamp(g, st, -2.2, -1.2, 3);
  add(g, B(2, 0.18, 0.6), st.wood, 0.6, 0.6, -1.2);
  for (const s of [-1, 1]) add(g, B(0.15, 0.55, 0.5), st.trim, 0.6 + s * 0.8, 0.3, -1.2);
  add(g, C(0.15, 0.2, 1.6), '#6b5040', 2.2, 0.8, -1);
  add(g, new THREE.SphereGeometry(1, 10, 8), key === 'modern' ? '#7a9a4a' : key === 'green' ? '#4f8a3a' : '#3f7a45', 2.2, 2.1, -1);
  return g;
}

// the fishing decks the player can build (which option, which water, where the cat sits); also the
// big map's rod icons (James 2026-12-06 「釣魚點請設計一個釣竿的圖案到大地圖上」)
const FISH_DECK = {
  river: { built: 'deck', place: 'home', seat: [4.5, -4.6] },
  wharf: { built: 'fishing', place: 'tamsui', seat: [5, -5.2] },
  ferry: { built: 'steps', place: 'luzhou', seat: [0, -1.6] },
  bitan: { built: 'fishing', place: 'xindian', seat: [4, -4.6] },
  jmRiver: { built: 'fishing', place: 'jingmei', seat: [4, -4.6] },
  dock: { built: 'fishing', place: 'datong', seat: [4, -4.6] },
};

export function createCivic(scene, { city, world, save, clock, game, player, needs, thoughts, affinity = null, phone = null, mail = null, explore = null, fishing = null, realty = null, go = null, gold = null, bank = null, shared = null, panel, onChange = () => {} }) {
  const root = new THREE.Group();
  scene.add(root);
  const CV = () => {
    const c = save.data.civic || (save.data.civic = {});
    c.lots = c.lots || {};
    c.style = c.style || {};
    c.daily = c.daily || { day: 0, done: [] };
    c.tasks = c.tasks || {};
    c.after = c.after || {};
    return c;
  };
  const persist = () => { save.update({ civic: CV() }); onChange(); shared?.publishSoon(); };
  const R = (id) => CV().lots[id] || null;
  const recOf = (id) => CV().lots[id] || (CV().lots[id] = { opt: null, paid: 0, due: null, built: null, queued: false });
  // 共享世界 (shared.js, James 2026-12-05): a district that belongs to the other player shows what
  // they built, read from the shared world record and never written into this save. R stays this
  // player's own record (money, rebates, building work); V is what stands on the lot (drawing,
  // opening districts, using a place). 貓貓金鋪 and 阿咪銀行 (bonus lots) stay each player's own.
  // 共享世界 (James 2026-12-05「板橋的阿咪銀行A不是已經蓋過了嗎？為何我到了還是建設預定地」): 阿咪銀行 is
  // one building in the shared city like any other lot (whoever owns 板橋新莊 builds it, both walk in
  // and both use it; each player's loans stay their own, bank.js). Only the pre-built 貓貓金鋪 (`free`)
  // stays each player's own. A 阿咪銀行 a player had built in their own save before still stands for them.
  const personal = (id) => !!LOT[id]?.free;
  const foreignD = (d) => !!shared?.foreign(d);
  // 捷運分線 (James 2026-12-06「不同起始點的玩家 能做的路線不一樣」, mrt-data.js MRT_SIDE): a station goes
  // by its lines, not by the district it stands in. This player's side is the start of their city
  // (永和 as the starting district, else 金門街).
  const mrtSide = () => ((shared?.starter === 'yonghe' && shared.mine('yonghe')) || (save.data.starter === 'yonghe' && !foreignD('yonghe')) ? 'yonghe' : 'kinmen');
  const sidesOf = (l) => [...new Set(MRT_STATIONS[l.station].lines.map((ln) => MRT_SIDE[ln]))];
  const mrtMine = (l) => sidesOf(l).includes(mrtSide());
  const withPartner = () => !!shared?.active && !!shared.partner;
  const mrtLinesOf = (mine) => Object.keys(MRT_SIDE).filter((ln) => (MRT_SIDE[ln] === mrtSide()) === mine);
  const mrtOwnFull = () => mrtLinesOf(true).filter((ln) => !!save.data.mrt?.full?.[ln]).length;
  // (alone: the other start's three lines open once this player's own three all run end to end)
  const mrtOtherOpen = () => !withPartner() && mrtOwnFull() >= mrtLinesOf(true).length;
  // (a station is the other player's when it is only on their lines, or, anywhere, once they have
  // started on it and this player hasn't: 先捐先得. What this save already built stays its own.)
  const mineRec = (id) => { const r = CV().lots[id]; return !!r && (!!r.built || r.paid > 0 || r.due != null || !!r.queued || !!r.phase); };
  const foreignLot = (id) => {
    const l = LOT[id];
    if (!l || personal(id)) return false;
    if (l.kind !== 'mrt') return foreignD(l.district);
    if (!withPartner() || mineRec(id)) return false;
    if (!mrtMine(l)) return true;
    return !!shared.lot(id) && !!(shared.lot(id).b || shared.lot(id).busy);
  };
  const ownerName = (d) => (shared?.owner(d) ? shared.nameOfUid(shared.owner(d)) : '');
  // whose lot it is, when it is the other player's
  const lotOwner = (lot) => (lot.kind === 'mrt' ? (shared?.partner?.name || '朋友') : ownerName(lot.district));
  let fview = {};
  const V = (id) => {
    if (!foreignLot(id) || (LOT[id].bonus && R(id)?.built)) return R(id);
    if (id in fview) return fview[id];
    const p = shared.lot(id);
    return (fview[id] = p && (p.b || p.busy) ? { opt: p.busy || p.b, built: p.b || null, level: p.lv || (p.b ? 1 : 0), paid: 0, due: null, queued: false, foreign: true, busy: !!p.busy } : null);
  };
  // the district a player who joined someone's world starts in: open at once, at half price
  // (James 2026-12-05: an old save can be given a starting district by hand, save.data.starter; it
  // works alone or in a shared world, as long as the district isn't the other player's)
  const starterD = (d) => (!!shared?.starter && shared.starter === d && shared.mine(d)) || (save.data.starter === d && !foreignD(d));
  const disc = (id) => (LOT[id] && areasOf(LOT[id]).some(starterD) ? 0.5 : 1);
  const fishOf = (id) => Math.ceil(LOT[id].fish * disc(id));
  // (the 捷運 "district" has a station theme where the others have a street style: this player's own,
  // 貓咪彩繪 until the 縫合任務 picks one)
  const mrtTheme = () => (MRT_THEMES[CV().mrtTheme] ? CV().mrtTheme : 'cat');
  const styleOf = (district) => (district === 'mrt' ? mrtTheme() : foreignD(district) ? shared.style(district) || 'brick' : CV().style[district]?.key || null);
  // the theme an entrance is drawn in: the builder's
  const themeOf = (id) => (foreignLot(id) ? (MRT_THEMES[shared?.style('mrt')] ? shared.style('mrt') : 'cat') : mrtTheme());
  const stateOf = (id) => {
    if (foreignLot(id)) { const v = V(id); return !v ? 'empty' : v.busy ? 'busy' : v.built ? 'built' : 'empty'; }
    const r = R(id);
    if (!r) return 'empty';
    if (r.due != null) return 'busy';
    if (r.queued) return 'queued';
    if (r.opt && r.opt !== r.built) return r.built ? 'rebuildFund' : 'funding';
    return r.built ? 'built' : 'empty';
  };
  // a lot built in phases (淡水's 河濱步道橋: James 2026-12-05 中期規劃書, three phases, the version
  // picked at the first and kept): r.phase = phases done so far
  const phaseOf = (id) => (LOT[id].phases && !R(id)?.built ? R(id)?.phase || 0 : null);
  const priceOf = (id) => Math.ceil((R(id)?.built ? Math.ceil(LOT[id].fish / 2) : phaseOf(id) != null ? LOT[id].phases[phaseOf(id)].fish : LOT[id].fish) * disc(id)); // a change costs half
  const daysOf = (id) => (phaseOf(id) != null ? LOT[id].phases[phaseOf(id)].days : LOT[id].days);
  const phaseText = (id) => (phaseOf(id) != null ? `第 ${phaseOf(id) + 1}/${LOT[id].phases.length} 期・` : '');
  const dayOfDue = (due) => Math.floor(due / 1440) + 1;
  const whenDone = (due) => { const hm = `${String(Math.floor((due % 1440) / 60)).padStart(2, '0')}:${String(due % 60).padStart(2, '0')}`; return dayOfDue(due) === clock.day ? `今天 ${hm}` : dayOfDue(due) === clock.day + 1 ? `明天 ${hm}` : `第 ${dayOfDue(due)} 天 ${hm}`; };
  const rushCost = (id) => { const r = R(id); return r?.due != null ? Math.max(RUSH, Math.ceil((r.due - clock.total) / 60) * RUSH) : 0; };
  function rush(id) {
    const r = R(id);
    if (stateOf(id) !== 'busy') return;
    const n = rushCost(id);
    if ((save.data.fish || 0) < n) { tell(`趕工要 ${n} 條（每小時 ${RUSH} 條），身上只有 ${Math.floor(save.data.fish || 0)} 條。`); return; }
    save.addFish(-n);
    sfx('pay');
    r.due = Math.floor(clock.total);
    persist();
    say(`付了 ${n} 條趕工費，工人加緊趕工，馬上就好！`);
    render();
  }
  const optName = (id, opt) => LOT[id].opts[opt]?.name || '';
  // two builds at a time in a district (James 2026-12-05, A); the third waits
  const busyIn = (district) => { const b = LOTS.filter((l) => l.district === district && stateOf(l.id) === 'busy'); return b.length >= 2 ? b[0] : null; };
  const builtIn = (district) => LOTS.filter((l) => l.district === district && V(l.id)?.built); // anybody's builds in the world count
  const say = (t) => thoughts.say(t);

  // ---- the lots on the map ----
  const sites = {};
  // a riverside lot: along the street from a riverbank secret place (explore.js), between road and water
  function riverLot(lot) {
    const sp = explore?.spots.find((q) => q.def.id === lot.place);
    if (!sp) return null;
    const r = sp.g.rotation.y;
    const nx = -Math.sin(r);
    const nz = -Math.cos(r);
    for (const o of [30, -30, 46, -46, 62, -62, 80, -80]) {
      const x = sp.x + sp.ux * o - nx * 0.5;
      const z = sp.z + sp.uz * o - nz * 0.5;
      const ok = [[0, 0], [-6, 0], [6, 0], [0, 3], [-6, 3], [6, 3], [0, -3]].every(([a, b]) => {
        const px = x + sp.ux * a + nx * b;
        const pz = z + sp.uz * a + nz * b;
        return !city.inWater(px, pz) && !city.roadAt(px, pz, 0.5);
      });
      if (ok) return { x, z, nx, nz, ux: sp.ux, uz: sp.uz };
    }
    return null;
  }
  // what a district still asks for: [{ key, text, ok }] (the task last, once the rest is done)
  const HEART_NAME = { gao: '高市長', lala: '拉拉' };
  const fetchTask = (fxId) => Object.keys(TASKS).find((k) => TASKS[k].fixture === fxId);
  // 開區保護 (James 2026-12-06「以永和為例 我想做成 這些保護區 遊戲日20天前 開啟前置只有「永和區開發達50%」
  // 20天後直接取消這條改為無限制」): in a shared world, the districts of a starter's own line are kept for
  // the player who started there. For their first 20 game days (counted on that player's clock from when
  // the starter became theirs) the only thing that opens one is their own 永和 being 50% built, and the
  // other player can't open or claim them; after that there is no condition at all, for either player.
  const GUARD = { yonghe: ['zhonghe', 'xindian', 'zhongzheng', 'daan', 'jingmei', 'muzha', 'shenkeng'] };
  const GUARD_DAYS = 20;
  const guardOf = (d) => Object.keys(GUARD).find((g) => GUARD[g].includes(d)) || null;
  // how many days the guard has run (null: no guard: not shared, or the starter isn't anyone's starter)
  function guardDay(g) {
    if (!shared?.active) return null;
    if (shared.mine(g) && starterD(g)) {
      const c = CV();
      if (c.guardFrom == null) { c.guardFrom = clock.day; save.update({ civic: c }); }
      return Math.max(0, clock.day - c.guardFrom);
    }
    if (foreignD(g)) { const p = shared.lot('_guard'); return p && p.d === g ? p.n : null; }
    return null;
  }
  const guardHalf = (g) => Math.ceil(LOTS.filter((l) => l.district === g && !l.bonus).length * 0.5);
  // this player is kept out of district d (the other player's guard is still running)
  const guardedOut = (d) => { const g = guardOf(d); if (!g || !foreignD(g)) return false; const k = guardDay(g); return k != null && k < GUARD_DAYS; };
  function needParts(district) {
    let n = DISTRICTS[district]?.need;
    if (!n) return [];
    {
      const g = guardOf(district);
      const k = g ? guardDay(g) : null;
      if (k != null && !foreignD(district)) {
        if (k >= GUARD_DAYS && !(foreignD(g) && shared.mine(district))) return [];
        if (foreignD(g) && shared.mine(district)) { /* already this player's (claimed before the guard): the usual gates */ }
        else if (foreignD(g)) return [{ key: 'guard', text: `${DISTRICTS[g].name}玩家（${ownerName(g)}）的保護期，還有 ${GUARD_DAYS - k} 天`, ok: false }];
        else {
          const have = LOTS.filter((l) => l.district === g && !l.bonus && R(l.id)?.built).length;
          const half = guardHalf(g);
          return [{ key: 'guard', text: `${DISTRICTS[g].name}開發 ${Math.min(have, half)}/${half} 項（50%，保護期還有 ${GUARD_DAYS - k} 天，之後不用條件）`, ok: have >= half }];
        }
      }
    }
    // a joining player's own first district: only its opener; 永和 for the 永和起始線 is the player's
    // 本里 (James 2026-12-05 approved plan: open at once), so its builds can start on day one
    if (starterD(district)) n = district === 'yonghe' ? {} : n.lot ? { lot: n.lot } : {};
    const out = [];
    // ([a, b] = either district: the 永和起始線 joins the 金門街 line, James 2026-12-05)
    for (const key of ['built', 'built2']) {
      if (!n[key]) continue;
      const ds = [].concat(n[key][0]);
      const k = Math.max(...ds.map((d) => builtIn(d).length));
      out.push({ key, text: `${ds.map((d) => DISTRICTS[d].name).join('或')}蓋好 ${Math.min(k, n[key][1])}/${n[key][1]} 項`, ok: k >= n[key][1] });
    }
    if (n.hearts) { const h = affinity?.heartsOf?.(n.hearts[0]) ?? 0; out.push({ key: 'hearts', text: `${HEART_NAME[n.hearts[0]]} ♥${Math.min(h, n.hearts[1])}/${n.hearts[1]}`, ok: h >= n.hearts[1] }); }
    // D (James 2026-12-05): the slow conditions each have a quicker way round
    const stitched = save.data.stitch?.done || [];
    if (n.recycled) { const k = save.data.pickedLife ?? lifeStart(save.data); const altD = n.recycledAlt || 'home'; const all = LOTS.filter((l) => l.district === altD); const allHome = all.every((l) => V(l.id)?.built); out.push({ key: 'recycled', text: `生涯撿過的街上小東西 ${Math.min(k, n.recycled)}/${n.recycled} 件（或${DISTRICTS[altD].name} ${all.length} 項全部蓋好）`, ok: k >= n.recycled || allHome }); }
    if (n.workdays) { const k = save.data.job?.days || 0; const alt = n.workAlt || 3; out.push({ key: 'workdays', text: `上班 ${Math.min(k, n.workdays)}/${n.workdays} 天（或完成 ${alt} 項縫合計畫 ${Math.min(alt, stitched.length)}/${alt}）`, ok: k >= n.workdays || stitched.length >= alt }); }
    if (n.stitch) { const ids = [].concat(n.stitch); out.push({ key: 'stitch', text: `完成縫合計畫${ids.map((q) => `「${{ bus: '公車路網', zyBus: '中永和公車路網' }[q] || q}」`).join('或')}`, ok: ids.some((q) => stitched.includes(q)) }); }
    if (n.fishkinds) { const names = new Set(FISH.map((f) => f.name)); const k = Object.keys(save.data.fishing?.caught || {}).filter((nm) => names.has(nm)).length; out.push({ key: 'fishkinds', text: `釣過 ${Math.min(k, n.fishkinds)}/${n.fishkinds} 種魚（或完成自行車道三重→蘆洲段、永和→新店段）`, ok: k >= n.fishkinds || stitched.includes('bike2') || stitched.includes('xdBike') }); }
    if (n.mrt) {
      // (James 2026-12-06, 企劃書 3.1: 高市長 calls once 2 縫合計畫 are done and 4 districts are this player's own and open)
      const own = Object.keys(DISTRICTS).filter((d) => d !== 'mrt' && !foreignD(d) && districtOpen(d)).length;
      const ok = stitched.includes('mrt');
      out.push({ key: 'mrt', text: `完成縫合計畫「捷運路網規劃」${ok ? '' : `（高市長會在你完成 2 項縫合計畫 ${Math.min(2, stitched.length)}/2、開了 4 個區 ${Math.min(4, own)}/4 之後打電話來）`}`, ok });
    }
    if (n.letters) { const k = save.data.alumni?.n || 0; out.push({ key: 'letters', text: `學生的感謝信 ${Math.min(k, n.letters)}/${n.letters} 封`, ok: k >= n.letters }); }
    if (n.task) out.push({ key: 'task', text: TASKS[n.task].text, ok: !!CV().tasks[n.task], task: n.task });
    if (n.lot) out.push({ key: 'lot', text: `捐建「${LOT[n.lot].name}」`, ok: !!V(n.lot)?.built });
    // 共享世界 (James 2026-12-05「可以」): a district asked for belongs to the other player and they
    // haven't built enough there. Once everything else for this district is done, after 7 game days
    // (this player's own clock) 3 more builds of this player's own, anywhere, stand in for it.
    for (const q of out) {
      if ((q.key !== 'built' && q.key !== 'built2') || q.ok) continue;
      const ds = [].concat(n[q.key][0]);
      const need = ds[0];
      if (!ds.every(foreignD)) continue;
      const rest = out.every((o) => o === q || o.key === 'lot' || o.ok || ((o.key === 'built' || o.key === 'built2') && [].concat(n[o.key][0]).every(foreignD)));
      const wk = `${district}:${q.key}`;
      const W = CV().wait || (CV().wait = {});
      if (W[wk]?.alt) { q.ok = true; continue; }
      if (!rest) { if (W[wk]) delete W[wk]; continue; }
      const own = LOTS.filter((l) => !personal(l.id) && R(l.id)?.built).length;
      if (!W[wk]) { W[wk] = { day: clock.day, base: own }; save.update({ civic: CV() }); }
      const left = W[wk].day + 7 - clock.day;
      const k = own - W[wk].base;
      if (left > 0) q.text += `（${ownerName(need)}的區；${left} 天後可以改成自己多蓋 3 項）`;
      else { q.text += `，或自己再蓋 ${Math.min(k, 3)}/3 項（哪一區都可以）`; if (k >= 3) { q.ok = true; W[wk].alt = true; } }
    }
    return out;
  }
  const districtOpen = (district) => foreignD(district) || needParts(district).every((q) => q.ok); // the other player's district is always open to walk round
  // a lot can be worked on once its district is open; the opener lot once everything else is done
  const restBuilt = (lot) => LOTS.every((l) => l.district !== lot.district || l.id === lot.id || l.last || l.bonus || !!V(l.id)?.built);
  // (a station: the 捷運 itself open, a district it stands in, and one of this player's lines, 分線)
  const lotOpen = (lot) => (lot.kind === 'mrt' ? districtOpen('mrt') && areasOf(lot).some(districtOpen) && (mrtMine(lot) || mrtOtherOpen()) : (districtOpen(lot.district) && (!lot.last || restBuilt(lot))) || (!!lot.opener && needParts(lot.district).every((q) => q.ok || q.key === 'lot')));
  const lotWhy = (lot) => (lot.kind === 'mrt' ? (!districtOpen('mrt') ? needLeft('mrt') : !mrtMine(lot) && !mrtOtherOpen() ? (withPartner() ? `這一站在${shared.partner.name || '朋友'}的路線上` : `先讓自己的三條線（${mrtLinesOf(true).map((ln) => MRT_LINES[ln].name).join('、')}）全線通車 ${mrtOwnFull()}/3`) : `要先開放${areasOf(lot).map((a) => DISTRICTS[a].name).join('或')}`) : districtOpen(lot.district) ? `先把${DISTRICTS[lot.district].name}其他的建設都蓋好` : needLeft(lot.district));
  // the task can be done once everything else is
  const taskReady = (district) => { if (foreignD(district)) return false; const ps = needParts(district); return ps.some((q) => q.key === 'task' && !q.ok) && ps.every((q) => q.key === 'task' || q.ok); };
  // the later districts' secret places, strays and houses wait for the district too
  if (explore?.gate) explore.gate.open = districtOpen;
  if (realty?.gate) { realty.gate.open = districtOpen; realty.gate.name = (d) => DISTRICTS[d]?.name || ''; realty.redraw?.(); }
  const needLeft = (district) => needParts(district).filter((q) => !q.ok).map((q) => q.text).join('、') || DISTRICTS[district].needText;
  for (const lot of LOTS) {
    const L = lot.place ? riverLot(lot) : city.lots.find((l) => l.purpose === lot.lot);
    if (!L) continue;
    const g = new THREE.Group();
    g.position.set(L.x, 0, L.z);
    g.rotation.y = Math.atan2(-L.nx, -L.nz); // local +z faces the road
    root.add(g);
    g.updateMatrixWorld(true);
    const W = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
    const site = { lot, L, g, W, shown: null, solids: [], sign: null, x: L.x, z: L.z };
    sites[lot.id] = site;
    // the notice board by the kerb: always there (where everything about the lot starts)
    const sp = W(lot.w / 2 - 1.2, lot.d / 2 - 0.4);
    world.interactables.push({
      name: `civic_${lot.id}`, x: sp.x, z: sp.z, y: 0, r: 3,
      get label() {
        const s = stateOf(lot.id);
        if (!lotOpen(lot)) return `建設預定地：${lot.name}（還沒開放）`;
        return s === 'busy' ? `${lot.name}：施工中` : s === 'built' ? `${optName(lot.id, V(lot.id).built)}：建設告示牌` : `建設預定地：${lot.name}`;
      },
      run: () => open(lot.id),
    });
    // using what's been built
    const up = W(0, 0.5);
    world.interactables.push({
      name: `civicUse_${lot.id}`, x: up.x, z: up.z, y: 0, r: Math.max(lot.w, lot.d) * 0.42,
      enabled: () => !!V(lot.id)?.built && stateOf(lot.id) !== 'busy' && !!useLabel(lot.id),
      get label() { return useLabel(lot.id); },
      run: () => use(lot.id),
    });
  }
  const tmpBox = (site, lx, lz, w, h, d) => {
    const p = site.W(lx, lz);
    const c = Math.abs(Math.cos(site.g.rotation.y));
    const s = Math.abs(Math.sin(site.g.rotation.y));
    const ex = (c * w + s * d) / 2;
    const ez = (s * w + c * d) / 2;
    const box = { min: new THREE.Vector3(p.x - ex, 0, p.z - ez), max: new THREE.Vector3(p.x + ex, h, p.z + ez), enabled: true };
    city.addColliders([box]);
    site.solids.push(box);
  };
  // what's solid on a built lot (keep the walk-in parts open)
  const SOLIDS = {
    lamp: [[0, 1.0, 2.6, 0.9, 0.8]],
    cats: [],
    bus: [[0, -1.3, 7, 3, 0.4]],
    play: [],
    garden: [],
    shop: [[0, -1.8, 12, 6.5, 7.6]],
    gold: [[0, -1.8, 13, 6.5, 7.6]],
    bank: [[0, -1.8, 13, 6, 7.6]],
    shelter: [[0, -5, 12, 4, 4]],
    river: [],
    center: [],
    sanPark: [],
    creek: [],
    garden2: [],
    temple: [[0, -4, 9, 4.2, 4]],
    ferry: [],
    heritage: [[0, -4, 14, 4.6, 6]],
    bridge: [],
    wharf: [],
    tpBridge: [],
    dock: [],
    dihua: [[0, -4.5, 16, 5, 5]],
    expo: [],
    blvd: [],
    yuanshan: [[0, -4, 14, 4.4, 5]],
    artpark: [],
    fuhe: [], park4: [], lehua: [], bopiliao: [[0, -4.5, 16, 5, 5]], longshan: [], ximen: [],
    hotspring: [], bathhouse: [[0, -4, 14, 4.6, 5]], beitouPark: [], skywalk: [], elephant: [], village44: [[0, -4.5, 16, 5, 3.6]], plaza: [],
    yhBus: [], yhCats: [], yhGarden: [], hongludi: [], huaxin: [], zhPark: [], bitan: [], xdOld: [[0, -4.5, 16, 5, 6]], hemei: [],
    gongguan: [], memorial: [[0, -7, 12, 2, 7]], guling: [[0, -4.5, 16, 3, 4]], forest: [], yongkang: [[0, -4, 16, 4, 4]], shida: [],
    jmRiver: [], jmNight: [], xianji: [], zoo: [[0, -6.5, 15, 1.2, 5.6]], nccu: [], mzMarket: [[0, -4, 16, 4, 4.6]], skOld: [[0, -4.5, 16, 4, 5.2]], yonganju: [[0, -6, 12, 3.6, 3.8]], skRiver: [],
  };
  function clearShown(site) {
    if (site.shown) {
      site.g.remove(site.shown);
      site.shown.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); });
      site.shown = null;
    }
    for (const s of site.solids) s.enabled = false;
    site.solids = [];
  }
  const isM = (lot) => lot.kind === 'mrt';
  function signLines(id) {
    const lot = LOT[id];
    const r = V(id);
    const s = stateOf(id);
    // the other player's work stops while they're away (their clock stops too)
    if (r?.foreign && s === 'busy') return ['施工中', optName(id, r.opt), shared.online() ? `${lotOwner(lot)}的工程` : '屋主休息中，暫停施工'];
    if (r?.foreign && s === 'built') return [optName(id, r.built), `捐贈：${lotOwner(lot)}`, lot.effect.split('，')[0].slice(0, 14)];
    if (s === 'busy') return ['施工中', `${optName(id, r.opt)}`, `${whenDone(r.due)} 完工`];
    if (s === 'queued') return ['等待開工', optName(id, r.opt), '等這一區的工程做完'];
    if (s === 'funding' || s === 'rebuildFund') return [phaseOf(id) ? `第 ${phaseOf(id) + 1} 期募資中` : '募資中', optName(id, r.opt), `${r.paid} / ${priceOf(id)} 條`];
    if (s === 'built') return [optName(id, r.built), `捐贈：林慢慢`, lot.effect.split('，')[0].slice(0, 14)];
    if (!lotOpen(lot)) return ['還沒開放', lot.name, (isM(lot) ? (!districtOpen('mrt') ? '捷運還在規劃' : !mrtMine(lot) && !mrtOtherOpen() ? (withPartner() ? `${lotOwner(lot)}的路線` : '自己三條線通車後') : `${areasOf(lot).map((a) => DISTRICTS[a].name).join('或')}還沒開放`) : lot.last && districtOpen(lot.district) ? '其他建設蓋完才開放' : needParts(lot.district).find((q) => !q.ok)?.text || '').slice(0, 14)];
    if (foreignLot(id)) return ['建設預定地', lot.name, `${lotOwner(lot)}的${isM(lot) ? '路線' : '區'}`.slice(0, 14)];
    return ['建設預定地', lot.name, `售價 ${fishOf(id)} 條・可選 ${Object.keys(lot.opts).length} 種`];
  }
  // draw a lot as it stands (or as `over` says, for a try-out)
  function show(id, over = null) {
    const site = sites[id];
    if (!site) return;
    clearShown(site);
    const lot = site.lot;
    const r = V(id);
    const s = stateOf(id);
    const g = new THREE.Group();
    const styleKey = over?.style || styleOf(lot.district) || 'brick';
    const isMrt = lot.kind === 'mrt';
    if (s === 'busy') {
      // the crew at work: barriers round it, scaffolding, a heap of sand
      add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), '#b9a58a', 0, 0.03, 0).castShadow = false;
      for (let k = 0; k < Math.floor(lot.w / 1.6); k++) add(g, B(1.4, 1, 0.12), k % 2 ? '#f4f2ec' : '#e0703a', -lot.w / 2 + 0.8 + k * 1.6, 0.5, lot.d / 2 - 0.2);
      for (const x of [-lot.w / 4, lot.w / 4]) for (const z of [-lot.d / 4, 0]) add(g, B(0.15, 4.5, 0.15), '#8a9096', x, 2.25, z);
      for (const y of [1.5, 3, 4.5]) add(g, B(lot.w / 2 + 0.3, 0.12, 0.12), '#8a9096', 0, y, -lot.d / 4);
      add(g, new THREE.ConeGeometry(1.4, 1.2, 10), '#d9c08a', -lot.w / 2 + 2, 0.6, -lot.d / 2 + 2);
      add(g, B(1.2, 1.2, 1.2), '#e0b030', lot.w / 2 - 2, 0.6, -lot.d / 2 + 2);
      if (isMrt) board(g, ['慢慢捷運', `${lot.name}`, '捷運施工中'], -lot.w / 4, 1.5, lot.d / 2 - 0.1, 2.6, 1.6, { bg: '#2b3a55', fg: '#ffffff', w: 256, h: 160, font: 36 });
    } else if (isMrt && (r?.built || (phaseOf(id) > 0 && r.opt))) {
      mrtGround(g, lot, themeOf(id));
      buildEntrance(g, r.built || r.opt, { station: lot.station, theme: themeOf(id), phase: r.built ? null : phaseOf(id) });
      for (const [lx, lz, w, h, d] of ENTRANCE_SOLIDS(!!MRT_STATIONS[lot.station].big)) tmpBox(site, lx, lz, w, h, d);
    } else if (r?.built || (phaseOf(id) > 0 && r.opt)) {
      dressing(g, lot, STREET_STYLES[styleKey]);
      BUILD[lot.kind || id](g, r.built || r.opt, r.built ? (lot.levels ? levelOf(id) : null) : phaseOf(id));
      for (const [lx, lz, w, h, d] of SOLIDS[lot.kind || id] || []) tmpBox(site, lx, lz, w, h, d);
    } else {
      // an empty lot: bare ground and a low rope fence
      add(g, new THREE.PlaneGeometry(lot.w, lot.d).rotateX(-Math.PI / 2), '#a8977c', 0, 0.03, 0).castShadow = false;
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, B(0.18, 0.9, 0.18), '#c9a46a', (x * lot.w) / 2, 0.45, (z * lot.d) / 2);
      for (const z of [-1, 1]) add(g, B(lot.w, 0.05, 0.05), '#e0703a', 0, 0.75, (z * lot.d) / 2);
      for (const x of [-1, 1]) add(g, B(0.05, 0.05, lot.d), '#e0703a', (x * lot.w) / 2, 0.75, 0);
      add(g, new THREE.SphereGeometry(0.6, 8, 6), '#7a9a4a', -lot.w / 4, 0.3, -lot.d / 5).scale.y = 0.5;
    }
    // the notice board
    add(g, B(0.12, 2.2, 0.12), '#7a5a3e', lot.w / 2 - 1.2 - 0.9, 1.1, lot.d / 2 - 0.6);
    add(g, B(0.12, 2.2, 0.12), '#7a5a3e', lot.w / 2 - 1.2 + 0.9, 1.1, lot.d / 2 - 0.6);
    board(g, signLines(id), lot.w / 2 - 1.2, 1.9, lot.d / 2 - 0.52, 2, 1.25, { bg: s === 'busy' ? '#f6d76a' : '#f6efe0', w: 256, h: 160, font: 34 });
    site.g.add(g);
    site.shown = g;
    g.updateMatrixWorld(true);
  }
  // 貓貓金鋪 stands from the start (James 2026-12-05 「金鋪不用玩家捐 直接蓋就好」); what anyone had
  // already paid into it (it was a 500 條 build for a few minutes) comes back by mail, once
  if (!CV().goldFree) {
    const cv = CV();
    cv.goldFree = true;
    const r = R('gold');
    const back = r ? (r.built ? Math.max(r.paid || 0, LOT.gold.fish) : r.paid || 0) : 0;
    const look = r?.built || r?.opt || 'old';
    cv.lots.gold = { opt: look, paid: 0, due: null, built: look, queued: false, since: clock.day };
    persist();
    if (back && mail) mail.post({ id: 'goldRefund', title: '貓貓金鋪的捐款退還', from: '高市長', date: `第 ${clock.day} 天`, body: `林慢慢你好：\n\n貓貓金鋪改成由老闆自己出錢蓋了，你之前捐的 ${back} 條全部退給你。謝謝你！\n\n金鋪已經開門了，在板橋車站附近。`, gifts: [{ kind: 'fish', n: back }] });
  }
  for (const id of Object.keys(sites)) show(id);

  // ---- B (James 2026-12-05): something to do once a place is built. 小咪 goes back once: takes a
  // photo of it finished, or hears what the first people using it think. A little 小魚乾 (5% of
  // what it cost, 10–60) and 高市長's affection. ----
  const AFTER_TALK = ['好棒喔，以後每天都要來！', '終於有這個了，謝謝你！', '我帶孫子來的，他玩得好開心。', '聽說是林慢慢捐的？好厲害的貓。', '以前這裡空空的，現在好熱鬧。', '我要拍照傳給我女兒看。'];
  const afterOf = (id) => (CV().after[id] && R(id)?.built && stateOf(id) !== 'busy' ? CV().after[id] : null);
  const afterPay = (id) => Math.max(10, Math.min(60, Math.round(LOT[id].fish * 0.05)));
  const afterText = (id) => (afterOf(id)?.kind === 'talk' ? `💬 完工任務：去聽聽第一批來用的人怎麼說（+${afterPay(id)} 條）` : `📸 完工任務：去拍一張完工照（+${afterPay(id)} 條）`);
  function afterNear() {
    for (const id of Object.keys(CV().after)) {
      if (!afterOf(id) || !sites[id]) continue;
      if (Math.hypot(sites[id].x - player.pos.x, sites[id].z - player.pos.z) < Math.max(LOT[id].w, LOT[id].d) / 2 + 8) return id;
    }
    return null;
  }
  if (world) {
    world.interactables.push({
      name: 'civicAfter', y: 0, r: 30,
      get x() { const id = afterNear(); return id ? player.pos.x : 1e9; },
      get z() { const id = afterNear(); return id ? player.pos.z : 1e9; },
      enabled: () => !!afterNear(),
      get label() { const id = afterNear(); return id ? (afterOf(id).kind === 'talk' ? `💬 聽聽大家怎麼說：${optName(id, R(id).built)}` : `📸 拍完工照：${optName(id, R(id).built)}`) : ''; },
      run: () => {
        const id = afterNear();
        if (!id) return;
        const a = afterOf(id);
        const n = afterPay(id);
        delete CV().after[id];
        save.addFish(n);
        affinity?.add('gao', 3, '');
        if (a.kind === 'talk') { sfx('paper'); say(`路過的人說：「${AFTER_TALK[(id.length + clock.day) % AFTER_TALK.length]}」高市長聽了很高興，給了 ${n} 條。`); }
        else { sfx('shutter'); say(`喀嚓！拍了一張「${optName(id, R(id).built)}」的完工照，傳給高市長。他回了 ${n} 條當謝禮。`); }
        persist();
      },
    });
  }

  // ---- a district's own shops (FIXTURES): shuttered until it opens ----
  const fixtures = [];
  for (const fx of FIXTURES) {
    const L = city.lots.find((l) => l.purpose === fx.lot);
    if (!L) continue;
    const g = new THREE.Group();
    g.position.set(L.x, 0, L.z);
    g.rotation.y = Math.atan2(-L.nx, -L.nz);
    root.add(g);
    g.updateMatrixWorld(true);
    const W = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
    const f = { fx, g, W, x: L.x, z: L.z, shown: null, isOpen: null };
    fixtures.push(f);
    tmpBox({ W, g, solids: [] }, 0, -fx.d / 2 + 3.4, fx.w - 2, 6, 6);
    const door = W(0, fx.d / 2 - 0.5);
    world.interactables.push({
      name: `civicFix_${fx.id}`, x: door.x, z: door.z, y: 0, r: 3.2,
      get label() {
        const tk = fetchTask(fx.id);
        if (tk && taskReady(fx.district)) return `${TASKS[tk].name}（${TASKS[tk].mark}）`;
        return districtOpen(fx.district) ? `進去逛逛：${fx.name}` : `${fx.name}（${DISTRICTS[fx.district].name}開放後營業）`;
      },
      run: () => {
        const tk = fetchTask(fx.id);
        if (tk && taskReady(fx.district)) { fetchDone(tk); return; }
        if (districtOpen(fx.district)) game.openShop(fx.shop); else say(`鐵門拉下來了，貼著「${DISTRICTS[fx.district].name}開放後營業」。`);
      },
    });
  }
  function showFixture(f) {
    const open = districtOpen(f.fx.district);
    if (f.isOpen === open) return;
    f.isOpen = open;
    if (f.shown) { f.g.remove(f.shown); f.shown.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); }); }
    const g = new THREE.Group();
    const { w, d, name, color } = f.fx;
    add(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#cfc9bd', 0, 0.035, 0).castShadow = false;
    const bz = -d / 2 + 3.4;
    add(g, B(w - 2, 6, 6), '#e9e2d4', 0, 3, bz);
    add(g, B(w - 1.6, 0.4, 6.4), '#7a6a5a', 0, 6.2, bz);
    board(g, [name], 0, 4.9, bz + 3.05, w - 3.5, 1.2, { bg: color, fg: '#ffffff', w: 380, h: 64, font: 38 });
    if (open) {
      add(g, B(w - 5, 3, 0.1), glassMat(), -1, 1.9, bz + 3.02);
      for (let k = 0; k < Math.floor((w - 2) / 2); k++) { const a = add(g, B(2, 0.12, 1.8), k % 2 ? '#f4f2ec' : color, -(w - 2) / 2 + 1 + k * 2, 3.6, bz + 3.8); a.rotation.x = -0.3; }
      if (f.fx.shop === 'heritageShop') { for (const [x, c] of [[-3.5, '#7a2e22'], [-1.6, '#5a2018']]) add(g, B(1.4, 1.2, 1.2), c, x, 0.6, bz + 4.2); add(g, new THREE.SphereGeometry(0.5, 10, 8), '#d8302a', 3, 3, bz + 3.6).scale.y = 1.2; }
      else if (f.fx.shop === 'sanWholesale') for (const [x, c] of [[-3.5, '#b7735c'], [-2, '#9a9a92'], [3, '#c9a46a']]) add(g, B(1.2, 0.8, 1), c, x, 0.4, bz + 4.2);
      else for (let k = 0; k < 2; k++) { add(g, B(0.9, 0.75, 0.9), '#f4f2ec', -2 + k * 3.5, 0.37, bz + 5); for (const s of [-1, 1]) add(g, C(0.25, 0.25, 0.45, 8), '#e0302a', -2 + k * 3.5 + s * 0.8, 0.22, bz + 5); }
    } else {
      // the roller shutter down
      add(g, B(w - 3, 3.4, 0.1), '#a8aaae', 0, 1.7, bz + 3.02);
      for (let k = 0; k < 10; k++) add(g, B(w - 3, 0.04, 0.12), '#8a8c90', 0, 0.2 + k * 0.33, bz + 3.05);
      board(g, [`${DISTRICTS[f.fx.district].name}開放後營業`], 0, 1.8, bz + 3.1, 4, 0.8, { bg: '#f6efe0', fg: '#3a2f28', w: 256, h: 52, font: 26 });
    }
    f.g.add(g);
    f.shown = g;
  }
  for (const f of fixtures) showFixture(f);

  // ---- a district's task: the 疏洪道淨灘 with 高市長 (James 2026-12-05 中期規劃書) ----
  const tasks = [];
  for (const [key, T] of Object.entries(TASKS)) {
    const district = Object.keys(DISTRICTS).find((k) => DISTRICTS[k].need?.task === key);
    if (!district) continue; // a task no district asks for any more (三重's 淨灘)
    if (T.fixture) {
      const f = fixtures.find((q) => q.fx.id === T.fixture);
      if (f) tasks.push({ key, district, g: f.g, piles: [] });
      continue;
    }
    const sp = explore?.spots.find((q) => q.def.id === T.where);
    if (!sp) continue;
    const g = new THREE.Group();
    sp.g.add(g);
    const piles = [];
    const LOCAL = [[-14, 3], [-8, 3.4], [8, 3.2], [14, 3.6], [20, 3]].slice(0, T.piles);
    LOCAL.forEach(([lx, lz], k) => {
      const pg = new THREE.Group();
      pg.position.set(lx, 0, lz);
      add(pg, B(0.7, 0.25, 0.5), '#cfe0e8', 0, 0.12, 0);
      add(pg, C(0.12, 0.12, 0.5, 8), '#6fb0d8', 0.4, 0.12, 0.2).rotation.z = Math.PI / 2;
      add(pg, B(0.5, 0.3, 0.4), '#c9a46a', -0.4, 0.15, -0.2);
      add(pg, new THREE.SphereGeometry(0.3, 8, 6), '#3a3a3a', 0.1, 0.25, -0.35).scale.y = 0.6;
      g.add(pg);
      const at = new THREE.Vector3(lx, 0, lz).applyMatrix4(sp.g.matrixWorld);
      const pile = { pg, done: () => (CV().tasks[`${key}Piles`] || []).includes(k) };
      piles.push(pile);
      world.interactables.push({
        name: `civicTask_${key}_${k}`, x: at.x, z: at.z, y: 0, r: 2.6, label: '撿垃圾（淨灘）',
        enabled: () => taskReady(district) && !pile.done(),
        run: () => {
          const c = CV();
          const got = c.tasks[`${key}Piles`] || (c.tasks[`${key}Piles`] = []);
          if (got.includes(k)) return;
          got.push(k);
          save.addItem(pickOne(['寶特瓶', '瓶蓋', '紙箱', '舊拖鞋']), 1);
          needs?.bump('energy', -3);
          pg.visible = false;
          if (got.length >= piles.length) {
            c.tasks[key] = clock.day;
            persist();
            player.setMood?.('smile', 4);
            needs?.bump('fun', 15);
            affinity?.add('gao', 5, '');
            say(`河堤撿乾淨了！撿到的東西可以拿回家給高市長回收。`);
            phone?.receive('gao', `今天的淨灘辛苦了。三重的里長說要謝謝你，那邊的建設預定地開放了，有空去看看。`);
          } else { persist(); say(`撿起來了。還有 ${piles.length - got.length} 堆。`); }
        },
      });
    });
    tasks.push({ key, district, g, piles });
  }
  const showTasks = () => { for (const t of tasks) { if (!t.piles.length) continue; const on = taskReady(t.district); t.g.visible = on; for (const p of t.piles) p.pg.visible = on && !p.done(); } };
  showTasks();
  // a fetch task: the shop hands over the one thing before it has opened (拉拉's 切仔麵)
  function fetchDone(key) {
    const T = TASKS[key];
    const c = CV();
    if (c.tasks[key]) return;
    c.tasks[key] = clock.day;
    const food = LALA_FOOD[T.food];
    if (food) save.addItem(food.name, 1);
    persist();
    player.setMood?.('smile', 4);
    affinity?.add(T.who, 5, '');
    say(`老闆還沒開店，聽說是要帶回去給拉拉的，特別先煮了一碗。${food ? `${food.name}放進背包了，回家拿給拉拉吧！` : ''}`);
    phone?.receive(T.who, '收到你買的切仔麵了嗎？……我等你回來！謝謝小咪。');
  }
  // whoever wants it asks, once, when everything but the task is done
  const invite = () => {
    for (const t of tasks) {
      if (!taskReady(t.district) || CV().tasks[`${t.key}Asked`]) continue;
      CV().tasks[`${t.key}Asked`] = clock.day;
      persist();
      const T = TASKS[t.key];
      phone?.receive(T.who || 'gao', T.ask);
      say(T.hint);
    }
  };

  // ---- 店面分紅 (James 2026-12-05: "建設本身也回本，例如店面每週用信件分一點營收給小咪"): a shop in
  // a storefront the cat paid for sends a letter every 7 days with a share of its takings
  // (30–50 條, so the 350 comes back in about two months)
  // 店面營收日報 (James 2026-12-05: "店面的營收改為每天寄信給玩家並報告營收（營收應該要是浮動的）").
  // Every morning one letter covers every storefront: yesterday's customers and takings, which move
  // with the day of the week and the luck of the day, and 小咪's 3% share of each. That comes to
  // about 3–10 條 a shop a day, the same ~40 a week as the weekly letter it replaces. Days missed
  // (asleep for longer, away) are added up into the next letter, at most 7.
  const SHOP_DAY = {
    civicBakery: { base: 110, ticket: 1.6, good: ['早上七點就有人排隊，菠蘿麵包全部賣光。', '附近國小校外教學，小朋友一人一個紅豆麵包。'], bad: ['下雨天，客人少了一點。', '烤箱下午出了點狀況，提早收攤。'] },
    civicCafe: { base: 90, ticket: 2, good: ['上班族一早排隊買美式，拉花的貓臉大家都在拍照。', '有人在網路上推薦了我們的鬆餅。'], bad: ['今天很熱，大家都去喝手搖了。', '咖啡機保養，下午才開門。'] },
    civicSweets: { base: 80, ticket: 2.2, good: ['貓掌餅乾變成人氣伴手禮了！', '有人一次訂了三個草莓蛋糕辦生日。'], bad: ['平日下午，客人比較少。', '下雨天，外送單比較多，來店的人少。'] },
    civicDouhua: { base: 95, ticket: 1.8, good: ['天氣好熱，紅豆剉冰一碗接一碗。', '放學時間，國中生一人一碗芋圓仙草。'], bad: ['寒流來，大家都去吃熱的了。', '芋圓下午就賣完，提早收攤。'] },
    civicEggcake: { base: 120, ticket: 1.4, good: ['貓咪雞蛋糕上了網路，排隊排到轉角。', '幼兒園老師一次訂了五十個。'], bad: ['下雨天，路過的人少了。', '烤模壞了一個，做得比較慢。'] },
    civicJuice: { base: 85, ticket: 2.1, good: ['大熱天，西瓜汁打到西瓜不夠用。', '健身房的客人都來買芭樂。'], bad: ['天氣涼，果汁賣得慢。', '水果批發晚到，中午才開門。'] },
  };
  const SHOP_SHARE = 0.03;
  function dayTake(key, day) {
    const S = SHOP_DAY[key] || SHOP_DAY.civicBakery;
    const weekend = (day - 1) % 7 >= 5; // day 1 is a Monday
    const luck = 0.65 + Math.random() * 0.7; // 0.65–1.35
    const people = Math.round(S.base * (weekend ? 1.3 : 1) * luck);
    const take = Math.round(people * S.ticket);
    const note = luck > 1.15 ? pickOne(S.good) : luck < 0.8 ? pickOne(S.bad) : weekend ? '週末人比較多。' : '';
    return { people, take, share: Math.max(1, Math.round(take * SHOP_SHARE)), note };
  }
  // (James 2026-12-06, a player's 回饋金 for days 44–46 never came: the 捷運沿線 bonus hook threw,
  // and the day had already been marked paid, so the letter for it was lost for good. Now the letter
  // is written first and the day is only marked once it's in the box; a hook that throws counts 0.)
  let payErr = false;
  const safeRate = (f, id) => { try { return +f(id) || 0; } catch (e) { console.error(e); return 0; } };
  function payShops() {
    if (!mail) return;
    const cv = CV();
    const upTo = clock.day - 1; // report whole days only
    if (cv.shopDay == null) { cv.shopDay = upTo; persist(); return; }
    repayLost();
    if (upTo <= cv.shopDay) return;
    const from = Math.max(cv.shopDay + 1, upTo - 6);
    let out;
    try { out = shopLetter(from, upTo); } catch (e) { if (!payErr) { payErr = true; console.error('回饋金', e); } return; } // tried again next second, the day not lost
    cv.shopDay = upTo;
    persist();
    if (!out.total) return;
    mail.post({
      id: `civicShopDay-${upTo}`, title: `城市建設回饋金（第 ${upTo} 天）`, from: '高市長', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n${from === upTo ? `第 ${upTo} 天` : `第 ${from}～${upTo} 天`}各區建設的回饋金：\n\n${out.sections.join('\n\n')}\n\n合計 ${out.total} 條。每天提撥花費的 3%，一區全部蓋完變成 6%。你捐的店買東西一律對折喔！${out.today.length ? `\n\n今天的活動：\n${out.today.join('\n')}` : ''}`,
      gifts: [{ kind: 'fish', n: out.total }],
    });
  }
  // 補發 (James 2026-12-06): the days whose letter the 捷運 bug ate. Going back from the last day
  // marked paid, every day with no 回饋金 letter in the box (read or not) is paid now in one
  // letter, at most 10 days; it stops at the first day that did get its letter. Once per save.
  function repayLost() {
    const cv = CV();
    if (cv.lostFix1 || cv.shopDay == null) return;
    cv.lostFix1 = true;
    const m = save.data.mail || {};
    const seen = new Set([...(m.own || []).map((x) => x.id), ...(m.read || []), ...(m.claimed || [])]);
    if (![...seen].some((id) => String(id).startsWith('civicShopDay-'))) { persist(); return; } // never had one: nothing was lost
    let from = cv.shopDay + 1;
    for (let d = cv.shopDay; d > cv.shopDay - 10 && d >= 1; d--) { if (seen.has(`civicShopDay-${d}`)) break; from = d; }
    persist();
    if (from > cv.shopDay) return;
    const upTo = cv.shopDay;
    let out;
    try { out = shopLetter(from, upTo); } catch (e) { cv.lostFix1 = false; if (!payErr) { payErr = true; console.error('回饋金補發', e); } return; }
    if (!out.total) return;
    mail.post({
      id: `civicLost-${upTo}`, title: `城市建設回饋金補發（第 ${from === upTo ? upTo : `${from}～${upTo}`} 天）`, from: '高市長', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n對不起！市府系統出了點問題，${from === upTo ? `第 ${upTo} 天` : `第 ${from}～${upTo} 天`}的回饋金信沒有寄出去。現在補發給你：\n\n${out.sections.join('\n\n')}\n\n合計 ${out.total} 條。謝謝你的耐心！`,
      gifts: [{ kind: 'fish', n: out.total }],
    });
  }
  // the 回饋金 for days from..upTo: one section a district, the 津貼, and today's events
  function shopLetter(from, upTo) {
    // 回饋金 (James 2026-12-05: "每一區有建設後，會依照已開啟的建設程度每天早上彙整一封回饋金（彙整所有
    // 項目提撥並加總的總額）給玩家"). Every finished lot gives back a share of what it cost each day:
    // 2% a day, 4% once its whole district is built (James's numbers, the same day).
    // Storefronts add their 3% of the day's takings. One letter, district by district, with the total.
    const fmt = (x) => String(Math.round(x)); // (whole 小魚乾, James 2026-12-07)
    const sections = [];
    let total = 0;
    const span = (r) => { if (r.since == null) r.since = clock.day - 1; return Math.max(0, upTo - Math.max(from, r.since) + 1); };
    for (const d of Object.keys(DISTRICTS)) {
      const lots = LOTS.filter((l) => l.district === d);
      const done = lots.filter((l) => R(l.id)?.built); // (貓貓金鋪 too, James 2026-12-05: 「銀行怎麼沒有列入回饋金裡面呢？還有金店」)
      if (!done.length) continue;
      const core = lots.filter((l) => !l.bonus); // (bonus lots: 貓貓金鋪, see LOTS)
      const ratio = core.filter((l) => R(l.id)?.built).length / core.length;
      const rate = ratio >= 1 ? 0.06 : 0.03; // (James 2026-12-05: 1.2%/2.4%, then "得再快一點": 2%/4%, then 「城市回饋金再增加50%」: 3%/6%)
      const rows = [];
      let sub = 0;
      for (const lot of done) {
        const r = R(lot.id);
        if (stateOf(lot.id) === 'busy' && !r.upgrading) continue; // (a 動物之家 being enlarged keeps paying for the levels it has: James 2026-12-05 「信件裡沒有動物之家」)
        const n = span(r);
        if (!n) continue;
        const spent = fishOf(lot.id) + (lot.levels || []).slice(0, levelOf(lot.id) - 1).reduce((a, q) => a + q.fish, 0);
        const plus = Math.min(0.01, safeRate(rateBonus, lot.id) + safeRate(rateBonus2, lot.id)); // (縫合計畫: places on the bus network, stitch.js; 捷運沿線, mrt.js; together at most +1%)
        let give = spent * (rate + plus) * n;
        let extra = '';
        if (lot.shop) {
          const days = [];
          for (let k = 0; k < n; k++) days.push(dayTake(r.built, upTo - k));
          const sum = (key) => days.reduce((a, q) => a + q[key], 0);
          give += sum('share');
          extra = `（來客 ${sum('people')} 人、營收 ${sum('take')} 條，含 3% 分紅 ${sum('share')} 條${n === 1 && days[0].note ? `；${days[0].note}` : ''}）`;
        }
        give = Math.round(give); // (each line a whole number so the lines add up to the total, James 2026-12-07)
        sub += give;
        const name = lot.shop ? SHOP_POOL[r.built]?.name || lot.name : lot.name;
        // (人流, James 2026-12-05: how many people used it, so the money has somewhere to come from)
        const kind = lot.id.startsWith('shelter_') ? 'shelter' : lot.use || lot.kind || lot.id;
        const used = !lot.shop && DAILY_USE[kind] ? Math.round(DAILY_USE[kind] * n * (0.8 + Math.random() * 0.4)) : 0;
        rows.push(`・${name}${lot.free ? '（市府代建，照 ' + lot.fish + ' 條計）' : ''}：${fmt(give)} 條${plus ? `（${safeRate(rateBonus, lot.id) ? '公車' : ''}${safeRate(rateBonus2, lot.id) ? '捷運' : ''}沿線 +${(plus * 100).toFixed(1)}%）` : ''}${extra}${used ? `（${n > 1 ? `${n} 天` : '昨天'}約 ${used} 人使用）` : ''}`);
      }
      if (!rows.length) continue;
      total += sub;
      sections.push(`【${DISTRICTS[d].name}】${d === 'mrt' ? '車站' : '建設'} ${done.length}/${lots.length}，每天提撥 ${(rate * 100).toFixed(1)}%\n${rows.join('\n')}\n小計 ${fmt(sub)} 條`);
    }
    // 幕僚津貼 and the like (stitch.js), once a day whatever was built
    let extras = [];
    try { extras = extraPay(upTo - from + 1) || []; } catch (e) { console.error(e); }
    for (const x of extras) { total += x.n; sections.push(`【${x.head}】\n・${x.text}：${x.n} 條`); }
    // 今天的活動 (③ 定期活動): what's on today at the places 小咪 built
    const today = [];
    for (const lot of LOTS) {
      const b = R(lot.id)?.built;
      const e = b && eventOn(lot.kind || lot.id, b, clock.day);
      if (e && !today.some((q) => q.startsWith(`・${e.name}`))) today.push(`・${e.name}（${optName(lot.id, b)}，${e.from}:00～${e.to}:00）`);
    }
    return { sections, today, total: Math.round(total) };
  }

  // 補發 (James 2026-12-05: "用信件補發 5 天份的城市回饋金給玩家"): once per save, from what that
  // player has built right now, 5 days at today's rates (2%, 4% for a finished district; storefronts
  // with an average day's 3% too). Saves with nothing built yet get nothing and aren't asked again.
  function backpay() {
    if (!mail) return;
    const cv = CV();
    if (cv.backpay5) return;
    cv.backpay5 = true;
    const rows = [];
    let total = 0;
    for (const d of Object.keys(DISTRICTS)) {
      const lots = LOTS.filter((l) => l.district === d);
      const done = lots.filter((l) => R(l.id)?.built);
      if (!done.length) continue;
      const rate = lots.every((l) => l.bonus || R(l.id)?.built) ? 0.06 : 0.03;
      let sub = 0;
      for (const lot of done) {
        const spent = fishOf(lot.id) + (lot.levels || []).slice(0, levelOf(lot.id) - 1).reduce((a, q) => a + q.fish, 0);
        sub += spent * rate * 5;
        if (lot.shop) { const S = SHOP_DAY[R(lot.id).built] || SHOP_DAY.civicBakery; sub += Math.round(S.base * S.ticket * SHOP_SHARE) * 5; }
      }
      total += sub;
      rows.push(`・${DISTRICTS[d].name}（${done.length} 項，每天 ${rate * 100}%）：${Math.round(sub)} 條`);
    }
    persist();
    total = Math.round(total);
    if (!total) return;
    mail.post({
      id: 'civicBackpay5', title: '城市建設回饋金補發（5 天份）', from: '高市長', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n城市建設開始有回饋金了！你之前捐的建設，補發 5 天份給你：\n\n${rows.join('\n')}\n\n合計 ${total} 條。之後每天早上都會寄回饋金的信。謝謝你讓城市變得更好！`,
      gifts: [{ kind: 'fish', n: total }],
    });
  }

  // hooks for stitch.js (縫合計畫)
  let rateBonus = () => 0;
  let rateBonus2 = () => 0; // (捷運沿線, mrt.js)
  let mrtView = null; // (the 🚇 捷運 tab's route map, mrt.js)
  let extraPay = () => [];
  const extTabs = [];
  // what shelter.js wants to hear about
  let onLevel = () => {};

  // ---- money ----
  function donate(id, n) {
    const lot = LOT[id];
    if (claimFirst(lot, () => donate(id, n))) return;
    const r = recOf(id);
    // (James 2026-12-05: 「補足」按了沒反應. Buttons are never greyed out now; whatever stops a
    // donation is said at the top of the panel, where it can be seen)
    if (!lotOpen(lot)) { tell(`${lot.name}還沒開放：${lotWhy(lot)}。`); return; }
    if (!r.opt) { tell('先選要蓋哪一種。'); return; }
    if (!isM(lot) && !styleOf(lot.district)) { view = 'style'; district = lot.district; tell('捐款前要先幫這一區選一種街道風格（第一次免費），選好再回來捐。'); return; }
    const need = priceOf(id) - r.paid;
    const have = Math.floor(save.data.fish || 0);
    if (need <= 0) { tell('這裡已經募滿了。'); return; }
    if (have <= 0) { tell(`小魚乾不夠：還差 ${need} 條，身上沒有小魚乾。先去上班吧。`); return; }
    if (have < Math.min(n, need)) { tell(`小魚乾不夠：要捐 ${Math.min(n, need)} 條，身上只有 ${have} 條。可以先按「捐 10」分次捐。`); return; }
    n = Math.min(n, need);
    notice = '';
    save.addFish(-n);
    r.paid += n;
    if (r.paid >= priceOf(id)) {
      r.paid = priceOf(id);
      if (busyIn(lot.district)) { r.queued = true; say(`募滿了！要等「${busyIn(lot.district).name}」做完才輪到這裡開工。`); }
      else start(id);
    } else say(`捐了 ${n} 條給「${lot.name}」。還差 ${priceOf(id) - r.paid} 條。`);
    persist();
    show(id);
    render();
  }
  function start(id) {
    const r = recOf(id);
    r.queued = false;
    r.due = buildDue(clock.total, priceOf(id), daysOf(id));
    say(`「${optName(id, r.opt)}」${phaseText(id)}開工了！${whenDone(r.due)}完工。`);
  }
  // 擴建 (動物之家): the next level, paid into upPaid and built like the rest
  // function declarations (hoisted): the lots are drawn further up while the civic module is still
  // being set up, and a built lot with levels asks for its level then (James 2026-12-05: a const here
  // threw on load for saves with a built 動物之家 / 街貓中心, the frame then failed by the 三合院 gate and
  // the cat could not move)
  function levelOf(id) { return V(id)?.built ? V(id).level || 1 : 0; }
  function nextLevel(id) { return LOT[id].levels && levelOf(id) && levelOf(id) <= LOT[id].levels.length ? LOT[id].levels[levelOf(id) - 1] : null; }
  function upgrade(id, n) {
    if (foreignLot(id)) return;
    const r = recOf(id);
    const nx = nextLevel(id);
    if (!nx || stateOf(id) !== 'built') return;
    const need = nx.fish - (r.upPaid || 0);
    const have = Math.floor(save.data.fish || 0);
    if (have < Math.min(n, need)) { tell(`小魚乾不夠：要捐 ${Math.min(n, need)} 條，身上只有 ${have} 條。`); return; }
    n = Math.min(n, need);
    notice = '';
    save.addFish(-n);
    r.upPaid = (r.upPaid || 0) + n;
    if (r.upPaid >= nx.fish) {
      if (busyIn(LOT[id].district)) { r.upPaid = nx.fish; say('募滿了！等這一區的工程做完就擴建。'); }
      else { r.upgrading = true; r.due = buildDue(clock.total, nx.fish, nx.days); say(`擴建開工了！${whenDone(r.due)}變成 Lv${levelOf(id) + 1}「${SHELTER_LEVELS[levelOf(id)]}」。`); }
    } else say(`捐了 ${n} 條擴建「${LOT[id].name}」。還差 ${nx.fish - r.upPaid} 條。`);
    persist();
    show(id);
    render();
  }
  // C (James 2026-12-05): a 完工紅包 of 10% of what that piece of work cost, the day it's done
  function redEnvelope(id, cost, what) {
    const n = Math.max(1, Math.round(cost * 0.1));
    save.addFish(n);
    phone?.receive('gao', `${what}完工了，市府發 ${n} 條完工紅包給你（花費的一成）。🧧`);
    return n;
  }
  function finish(id) {
    const r = recOf(id);
    if (r.upgrading) {
      redEnvelope(id, nextLevel(id)?.fish || 0, `${LOT[id].name}擴建`);
      r.upgrading = false;
      r.level = levelOf(id) + 1;
      r.upPaid = 0;
      r.due = null;
      persist();
      show(id);
      render();
      say(`「${LOT[id].name}」擴建好了：Lv${r.level}「${SHELTER_LEVELS[r.level - 1]}」！`);
      onLevel(id, r.level);
      return;
    }
    const ph = phaseOf(id);
    redEnvelope(id, priceOf(id), ph != null && ph + 1 < LOT[id].phases.length ? `${LOT[id].name}第 ${ph + 1} 期` : optName(id, r.opt));
    if (ph != null && ph + 1 < LOT[id].phases.length) {
      // one phase done: the next one is paid for the same way (same version)
      r.phase = ph + 1;
      r.due = null;
      r.paid = 0;
      persist();
      show(id);
      render();
      say(`「${optName(id, r.opt)}」第 ${ph + 1} 期完工了！第 ${ph + 2} 期要 ${priceOf(id)} 條。`);
      phone?.receive('gao', `${LOT[id].name}第 ${ph + 1} 期完工了，還差 ${LOT[id].phases.length - ph - 1} 期。市長看好你。`);
      return;
    }
    const first = !r.built;
    r.built = r.opt;
    if (first) { r.since = clock.day; if (LOT[id].levels) { r.level = 1; setTimeout(() => onLevel(id, 1), 0); } if (!LOT[id].free) CV().after[id] = { kind: AFTER_KINDS[(LOTS.indexOf(LOT[id]) + clock.day) % AFTER_KINDS.length] }; }
    r.due = null;
    r.paid = 0;
    persist();
    show(id);
    render();
    const near = Math.hypot(player.pos.x - sites[id].x, player.pos.z - sites[id].z) < 150;
    const msg = first ? `「${optName(id, r.built)}」蓋好了！上面有我的名字耶。` : `「${LOT[id].name}」改成${optName(id, r.built)}了。`;
    if (near) say(msg);
    if (first) {
      affinity?.add('gao', 5, '');
      phone?.receive('gao', `聽說巷口的${optName(id, r.built)}完工了，捐贈的人是林慢慢？很好，市長以你為榮。`);
    } else if (!near) phone?.receive('gao', `${LOT[id].name}改好了，我剛剛經過有看到。`);
  }

  // ---- street styles ----
  function setStyle(district, key) {
    if (foreignD(district)) return;
    const s = CV().style[district] || (CV().style[district] = {});
    if (!s.key) {
      s.key = key;
      s.since = clock.day;
      persist();
      for (const l of LOTS) if (l.district === district) show(l.id);
      say(`這一區就用「${STREET_STYLES[key].name}」！`);
      render();
      return;
    }
    if (s.key === key || s.next) return;
    const wait = (s.since || 0) + STYLE_EVERY - clock.day;
    if (wait > 0) { say(`風格 30 天才能換一次，還要 ${wait} 天。`); return; }
    const cost = styleCost(district);
    if ((save.data.fish || 0) < cost) { say(`換風格要 ${cost} 條，小魚乾不夠。`); return; }
    save.addFish(-cost);
    s.next = { key, due: dueOf(clock.total, STYLE_DAYS) };
    persist();
    say(`好，請工人把整區換成「${STREET_STYLES[key].name}」，第 ${dayOfDue(s.next.due)} 天早上 7 點換好。`);
    render();
  }
  // 站內外觀主題 (企劃書 3.1): free the first time (the 縫合任務's proposal), MRT_THEME_COST to change
  function setMrtTheme(key, free = false) {
    if (!MRT_THEMES[key] || (CV().mrtTheme === key && !free)) return false;
    if (!free) {
      if ((save.data.fish || 0) < MRT_THEME_COST) { tell(`換站內主題要 ${MRT_THEME_COST} 條，小魚乾不夠。`); return false; }
      save.addFish(-MRT_THEME_COST);
      sfx('pay');
    }
    CV().mrtTheme = key;
    persist();
    for (const l of LOTS) if (isM(l)) show(l.id);
    if (!free) say(`捷運站都換成「${MRT_THEMES[key].name}」了！`);
    onTheme();
    render();
    return true;
  }
  let onTheme = () => {};
  const styleCost = (district) => Math.max(20, Math.ceil(builtIn(district).reduce((a, l) => a + l.fish, 0) * 0.2));

  // ---- using what's built (each once a game day) ----
  const D = () => { const d = CV().daily; if (d.day !== clock.day) { d.day = clock.day; d.done = []; } return d; };
  const usedToday = (id) => D().done.includes(id);
  // 永和起始線 (James 2026-12-05): 永和's three starter places work like 本里's
  const TWIN = { yhBus: 'bus', yhCats: 'cats', yhGarden: 'garden' };
  const markUsed = (id) => { D().done.push(id); persist(); };
  function useLabel(id) {
    const r = V(id);
    if (!r?.built) return '';
    if ((LOT[id].kind || id) === 'lamp' || LOT[id].kind === 'shelter') return '';
    const k = TWIN[id] || id;
    if (k === 'bus') return '坐在公車亭休息';
    if (id === 'bitan' && r.built === 'fishing') return fishing?.active ? '' : '在碧潭平台釣魚';
    if (id === 'jmRiver' && r.built === 'fishing') return fishing?.active ? '' : '在景美溪平台釣魚';
    if (LOT[id].shop) return `進去逛逛：${SHOP_POOL[r.built]?.name || ''}`;
    if (id === 'gold') return gold ? '進金鋪買賣黃金' : '';
    if (id === 'bank') return bank ? '進阿咪銀行' : '';
    if (id === 'river' && r.built === 'deck') return fishing?.active ? '' : '在平台上釣魚';
    if (id === 'ferry' && r.built === 'steps') return fishing?.active ? '' : '坐在親水階梯釣魚';
    if (id === 'wharf' && r.built === 'fishing') return fishing?.active ? '' : '在碼頭釣魚';
    if (id === 'dock' && r.built === 'fishing') return fishing?.active ? '' : '在大稻埕碼頭釣魚';
    if (usedToday(id)) return '';
    if (LOT[id].opts?.[r.built]?.act) return LOT[id].opts[r.built].act;
    return {
      cats: '看看街貓', play: { slide: '玩溜滑梯', swing: '盪鞦韆', tower: '爬貓跳台' }[r.built], garden: '到菜園領東西',
      river: { bike: '在休息站坐一下', flowers: '坐在草坡上看河' }[r.built],
      center: { plaza: '到廟埕坐坐', hall: '參加社區課程', library: '借書來看' }[r.built],
      sanPark: { court: '去投籃', picnic: '在大樹下野餐', dogs: '去狗狗公園玩' }[r.built],
      temple: { paint: '拜拜', pavilion: '在涼亭坐一下', stage: '聽一齣布袋戲' }[r.built],
      creek: { steps: '走到溪邊', boardwalk: '坐在木棧道泡腳', rock: '躺在大石頭上曬太陽' }[r.built],
      garden2: { roses: '領玫瑰種子', coop: '去共耕菜園', butterfly: '去看蝴蝶' }[r.built],
      ferry: { dock: '坐在渡口看河', kite: '放風箏' }[r.built],
      heritage: { teahouse: '喝一杯老人茶', museum: '去看展', inn: '在民宿睡午覺' }[r.built],
      bridge: { wood: '走一趟步道橋', arch: '走一趟白色拱橋', sunset: '在觀景台看夕陽' }[r.built],
      wharf: { cafe: '在碼頭咖啡座坐一下', music: '聽街頭表演' }[r.built],
      tpBridge: { deck: '走一趟河濱步道', glow: '走一趟夜光步道', bench: '坐在長椅上看台北橋' }[r.built],
      dock: { market: '逛貨櫃市集', sunset: '坐在階梯上看夕陽' }[r.built],
      dihua: { goods: '逛南北貨行', tea: '喝一杯老茶', cloth: '去布莊看花布' }[r.built],
      expo: { sea: '在花海裡走走', maze: '走一趟花牆迷宮', glass: '進溫室坐一下' }[r.built],
      blvd: { camphor: '在樟樹下散步', cafe: '在樹下喝咖啡', arcade: '逛一趟騎樓' }[r.built],
      yuanshan: { platform: '在月台喝咖啡', rail: '看鐵道展', fair: '逛假日市集' }[r.built],
      artpark: { sculpture: '去看雕塑', sketch: '畫一張寫生', stage: '聽一段音樂' }[r.built],
      fuhe: { bike: '騎一圈單車道', picnic: '在草地上野餐', night: '在看台看對岸' }[r.built],
      park4: { library: '在草坪看書', skate: '去溜冰', kids: '玩溜滑梯' }[r.built],
      lehua: { neon: '逛夜市', lantern: '逛燈籠美食街', seats: '坐下來吃東西' }[r.built],
      bopiliao: { brick: '走一趟紅磚老街', books: '去老書店翻書', candy: '逛柑仔店' }[r.built],
      longshan: { pond: '看錦鯉', lantern: '走一趟燈籠步道', stage: '看廟口戲' }[r.built],
      ximen: { busker: '看街頭表演', poster: '在看板前拍照', zebra: '走彩色斑馬線' }[r.built],
      hotspring: { footbath: '泡腳', egg: '煮一顆溫泉蛋', maple: '走一趟木棧道' }[r.built],
      bathhouse: { wood: '泡湯', museum: '看溫泉文物', tea: '在茶室坐一下' }[r.built],
      beitouPark: { pavilion: '在涼亭散步', reading: '在樹下看書', creek: '玩溪水' }[r.built],
      skywalk: { glass: '走一趟空中步道', green: '走一趟綠意步道', light: '走一趟燈光步道' }[r.built],
      elephant: { stairs: '爬一段象山', deck: '上觀景台', photo: '拍一張 101' }[r.built],
      village44: { market: '逛眷村市集', craft: '逛文創小店', story: '看老兵故事' }[r.built],
      plaza: { stage: '看舞台表演', tree: '看聖誕樹', fountain: '看音樂噴泉' }[r.built],
      hongludi: { stairs: '爬一段石階', tea: '在奉茶亭坐一下', view: '在平台看夜景' }[r.built],
      huaxin: { market: '逛南洋早市', tea: '喝一杯奶茶', water: '去廣場玩水' }[r.built],
      zhPark: { dance: '跳土風舞', pond: '看生態池', kids: '玩遊戲場' }[r.built],
      bitan: { lights: '走一趟吊橋步道', swan: '划天鵝船' }[r.built],
      xdOld: { tea: '喝一杯包種茶', snack: '吃古早味點心', ferry: '看渡船頭小館' }[r.built],
      hemei: { stairs: '爬一段和美山', deck: '在平台看碧潭', bugs: '找昆蟲' }[r.built],
      gongguan: { deck: '在河邊坐一下', music: '聽河岸音樂', bike: '在單車驛站休息' }[r.built],
      memorial: { stage: '看舞台表演', flowers: '逛花海', kite: '放風箏' }[r.built],
      guling: { books: '翻舊書', theatre: '看小劇場', records: '聽黑膠唱片' }[r.built],
      forest: { amphi: '聽音樂台表演', pond: '看鷺鷥', lawn: '躺在大草坪上' }[r.built],
      yongkang: { ice: '吃芒果冰', dumpling: '吃小籠包', teahouse: '在茶館喝茶' }[r.built],
      shida: { stalls: '逛小吃攤', clothes: '逛小服飾店', seats: '坐下來吃東西' }[r.built],

    }[k] || '';
  }
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  function use(id) {
    const r = V(id);
    if (!r?.built) return;
    const site = sites[id];
    const k = TWIN[id] || id;
    if (k === 'bus') {
      const p = site.W(0, -0.4);
      game.rest({ x: p.x, y: 0.95, z: p.z, action: 'sit', mood: 'smile', line: '坐著等一下，風吹起來好舒服。', hop: true, kind: 'rest', face: site.g.rotation.y });
      return;
    }
    if (LOT[id].shop) { game.openShop(r.built); return; }
    if (id === 'gold') { gold?.open(); return; }
    if (id === 'bank') { bank?.open(); return; }
    const deck = FISH_DECK[id];
    if (deck && r.built === deck.built) {
      fishing?.fishFrom(deck.place, site.W(...deck.seat), site.g.rotation.y + Math.PI);
      return;
    }
    if (usedToday(id)) return;
    markUsed(id);
    // (永和線的支線, James 2026-12-05: what they give is written on the lot, see jmRiver)
    const o = LOT[id].opts?.[r.built];
    if (o?.act) {
      const night = clock.hour >= 18 || clock.hour < 5;
      for (const [k2, v] of Object.entries(o.fx || {})) needs?.bump(k2, k2 === 'fun' && o.night && night ? o.night : v);
      let line = pickOne(o.night && !night && o.day ? o.day : o.say);
      if (o.gift && Math.random() < 0.3) { const it = pickOne(o.gift); save.addItem(it, 1); line += `還叼了一個${it}給我。`; }
      if (o.seed && Math.random() < 0.4) {
        const flowers = Object.keys(CROPS).filter((c) => CROPS[c].kind === 'flower' && !CROPS[c].rare);
        const c = pickOne(flowers.length ? flowers : ['marigold']);
        save.addItem(seedName(c), 1);
        line += `老闆娘送我一包${CROPS[c].name}的種子。`;
      }
      say(line);
      player.setMood?.('smile', 3);
      return;
    }
    if (k === 'cats') {
      if (r.built === 'house') { needs?.bump('fun', 20); say('摸摸睡在小木屋裡的街貓。呼嚕呼嚕……'); }
      else if (r.built === 'plaza') { needs?.bump('fun', 10); needs?.bump('energy', 10); say('跟街貓一起在廣場上跑來跑去！'); }
      else {
        needs?.bump('fun', 10);
        const got = Math.random() < 0.7 ? pickOne(['樹枝', '落葉', '瓶蓋', '紙箱', '彈珠']) : null;
        if (got) save.addItem(got, 1);
        say(got ? `街貓吃飽了，還叼了一個${got}給我。可以拿去給高市長回收。` : '街貓吃得好開心。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'play') {
      needs?.bump('fun', 15);
      player.setMood?.('smile', 3);
      say({ slide: '從城堡上溜下來～再一次！', swing: '盪得好高，看得到屋頂！', tower: '一層一層跳到最上面了！' }[r.built]);
    } else if (id === 'river') {
      if (r.built === 'bike') { needs?.bump('energy', 15); say('在休息站喝口水，騎車的人一直跟我打招呼。'); }
      else {
        needs?.bump('fun', 15);
        const flowers = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'flower' && !CROPS[k].rare);
        const k = pickOne(flowers.length ? flowers : ['marigold']);
        save.addItem(seedName(k), 1);
        say(`草坡上的野花好漂亮，撿到一包${CROPS[k].name}的種子。`);
      }
      player.setMood?.('smile', 3);
    } else if (id === 'center') {
      if (r.built === 'plaza') { needs?.bump('fun', 12); say('看阿伯下棋，旁邊的人比下棋的還緊張。'); }
      else if (r.built === 'hall') {
        needs?.bump('fun', 10);
        if (Math.random() < 0.7) { const m = save.data.mats || (save.data.mats = {}); m.wood = (m.wood || 0) + 2; save.update({ mats: m }); say('今天上木工課，老師多給了我 2 片木板。'); }
        else say('今天的社區課程是插花，我插得歪歪的。');
      } else { needs?.bump('fun', 15); needs?.bump('energy', 5); say('借了一本貓咪的繪本，看得好入迷。'); }
      // 節日當天：社區摸彩
      if (clock.festival) { const n = 5 + Math.floor(Math.random() * 16); save.addFish(n); say(`今天過節，活動中心在摸彩！抽到 ${n} 條小魚乾。`); }
      player.setMood?.('smile', 3);
    } else if (id === 'sanPark') {
      if (r.built === 'court') { needs?.bump('fun', 15); needs?.bump('energy', -5); say('投了好幾球，進了一球！旁邊的國中生幫我拍手。'); }
      else if (r.built === 'picnic') { needs?.bump('food', 20); needs?.bump('fun', 10); say('在大樹下吃東西，風吹過來好舒服。'); }
      else {
        needs?.bump('fun', 15);
        if (Math.random() < 0.5) { save.addItem('樹枝', 1); say('狗狗們追來追去，有一隻叼了一根樹枝給我。'); }
        else say('跟狗狗們一起在草地上跑，跑到喘。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'temple') {
      if (r.built === 'paint') {
        needs?.bump('fun', 10);
        if (Math.random() < 0.3) { const n = 3 + Math.floor(Math.random() * 6); save.addFish(n); say(`求到一支上上籤！廟公塞了 ${n} 條小魚乾給我。`); }
        else say('拜拜，保佑家裡每個人都平安，還有拉拉不要再忘記餵我。');
      } else if (r.built === 'pavilion') {
        const p = site.W(5.4, 3.3);
        needs?.bump('energy', 12);
        game.rest({ x: p.x, y: 0.55, z: p.z, action: 'sit', mood: 'smile', line: '涼亭下好涼，阿伯在旁邊泡茶。', hop: true, kind: 'rest', face: site.g.rotation.y });
        return;
      } else {
        needs?.bump('fun', 15);
        if (clock.festival) { needs?.bump('fun', 10); say('過節加演！今天演到孫悟空大鬧天宮，好熱鬧。'); }
        else say('布袋戲演到一半，壞人被打飛出去，台下的小孩都在笑。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'creek') {
      if (r.built === 'steps') { needs?.bump('energy', 12); say('一階一階走到溪邊，溪水好清，看得到小魚。'); }
      else if (r.built === 'boardwalk') { needs?.bump('fun', 15); say('把腳伸進溪裡……好冰！但好舒服。'); }
      else { needs?.bump('fun', 10); needs?.bump('energy', 10); say('大石頭曬得暖暖的，翻個身繼續睡。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'ferry') {
      if (r.built === 'dock') { needs?.bump('fun', 15); say(clock.hour >= 16 ? '太陽掉進淡水河那邊了，舊渡船被照得金金的。' : '坐在渡口看河，阿伯說以前坐船到對岸只要五毛錢。'); }
      else { needs?.bump('fun', 15); needs?.bump('energy', 5); say('風箏飛起來了！線一直拉著我跑……'); }
      player.setMood?.('smile', 3);
    } else if (id === 'bridge') {
      const dusk = clock.hour >= 16 && clock.hour < 19;
      if (r.built === 'wood') { needs?.bump('energy', 12); say('木板咚咚咚，河面上有好多船。'); }
      else if (r.built === 'arch') { needs?.bump('fun', 15); say(clock.hour >= 18 ? '拱橋的燈亮了，倒影在河裡晃啊晃。' : '站在拱橋最高的地方，看得到觀音山。'); }
      else { needs?.bump('fun', dusk ? 25 : 10); say(dusk ? '太陽慢慢掉進海裡，整條河都是金色的……' : '白天也很漂亮，不過傍晚再來看夕陽更好。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'wharf') {
      if (r.built === 'cafe') { needs?.bump('food', 15); needs?.bump('fun', 15); say('喝一杯冰拿鐵，海風吹過來，鬍鬚都翹起來了。'); }
      else {
        needs?.bump('fun', 18);
        if (Math.random() < 0.3) { const g = pickOne(['手寫明信片', '小貝殼', '紙摺小船']); save.addItem(g, 1); say(`表演完，表演的人送我一個${g}！`); }
        else say(pickOne(['今天是烏克麗麗，大家跟著拍手。', '有人在變魔術，硬幣從我耳朵裡變出來！', '街頭歌手唱了一首海的歌，好好聽。']));
      }
      player.setMood?.('smile', 3);
    } else if (id === 'tpBridge') {
      const night = clock.hour >= 18 || clock.hour < 5;
      if (r.built === 'deck') { needs?.bump('energy', 12); say(clock.hour >= 7 && clock.hour < 9 ? '台北橋上的機車瀑布！一整排車燈往台北流過去。' : '沿著河堤走，台北橋就在旁邊，風好大。'); }
      else if (r.built === 'glow') { needs?.bump('fun', night ? 20 : 15); say(night ? '地上的小燈一路亮到橋下，像走在銀河裡。' : '白天看不出來，晚上這些小燈會亮吧？'); }
      else {
        const p = site.W(0, -1);
        needs?.bump('energy', 10);
        needs?.bump('fun', 5);
        game.rest({ x: p.x, y: 0.75, z: p.z, action: 'sit', mood: 'smile', line: '坐著看台北橋，車子一台一台過去。', hop: true, kind: 'rest', face: site.g.rotation.y + Math.PI });
        return;
      }
      player.setMood?.('smile', 3);
    } else if (id === 'dock') {
      if (r.built === 'market') { needs?.bump('food', 15); needs?.bump('fun', 10); say(pickOne(['貨櫃裡的老闆給我試吃一口杏仁露，好香。', '逛了一圈，每一個貨櫃都是不同的小店。', '有一個貨櫃在賣手做貓項圈，我一直看。'])); }
      else { const dusk = clock.hour >= 16 && clock.hour < 19; needs?.bump('fun', dusk ? 25 : 10); say(dusk ? '太陽掉到觀音山後面，整條淡水河都是橘色的。' : '坐在階梯上吹風，傍晚再來看夕陽。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'dihua') {
      if (r.built === 'goods') {
        needs?.bump('food', 15);
        if (Math.random() < 0.3) { const n = 3 + Math.floor(Math.random() * 5); save.addFish(n); say(`老闆說我很會挑貨，塞了 ${n} 條小魚乾給我。`); }
        else say(pickOne(['老闆給我試吃一片烏魚子，鹹鹹香香的。', '香菇堆得像小山一樣，聞起來好香。', '干貝一顆一顆亮晶晶的，好想偷一顆。']));
      } else if (r.built === 'tea') { needs?.bump('energy', 15); needs?.bump('fun', 5); say('老闆焙了一爐烏龍，整條街都是茶香。'); }
      else {
        needs?.bump('fun', 12);
        if (Math.random() < 0.5) { save.addItem('毛線球', 1); say('布莊阿姨剪了一段碎布，還給我一顆毛線球。'); }
        else say('一捆一捆的花布好漂亮，我在布堆裡打了一個滾。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'expo') {
      if (r.built === 'sea') {
        needs?.bump('fun', 15);
        const flowers = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'flower' && !CROPS[k].rare);
        if (Math.random() < 0.5 && flowers.length) { const k = pickOne(flowers); save.addItem(seedName(k), 1); say(`花海裡好香，撿到一包${CROPS[k].name}的種子。`); }
        else say('整片花海，我躲進去就看不到了。');
      } else if (r.built === 'maze') { needs?.bump('fun', 18); say('繞了好幾圈才走出來，花牆好高！'); }
      else { needs?.bump('energy', 10); needs?.bump('fun', 10); say('溫室裡暖暖的，好多比我還大的葉子。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'blvd') {
      if (r.built === 'camphor') { needs?.bump('energy', 12); say('老樟樹的味道好清涼，樹蔭一路連到下一個路口。'); }
      else if (r.built === 'cafe') { needs?.bump('food', 15); needs?.bump('fun', 10); say('在樹下喝一杯拿鐵，葉子的影子在桌上晃。'); }
      else { needs?.bump('fun', 12); say('騎樓整理好了，燈籠一盞一盞，下雨也不怕。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'yuanshan') {
      if (r.built === 'platform') { needs?.bump('food', 15); needs?.bump('energy', 10); say('坐在舊月台邊喝咖啡，好像等一班很久以前的火車。'); }
      else if (r.built === 'rail') { needs?.bump('fun', 17); say(pickOne(['老火車頭好大，輪子比我高三倍。', '展櫃裡有一張很舊的硬紙車票，寫著「圓山」。', '牆上的老照片裡，月台站滿了戴帽子的人。'])); }
      else {
        needs?.bump('fun', 12);
        if (Math.random() < 0.3) { const it = pickOne(['手寫明信片', '紙摺小船', '小貝殼']); save.addItem(it, 1); say(`市集的攤主送我一個${it}。`); }
        else say('市集裡有手做果醬、老唱片，還有人在賣貓咪明信片。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'artpark') {
      if (r.built === 'sculpture') { needs?.bump('fun', 15); say('有一座雕塑好像我，我在旁邊坐了好久。'); }
      else if (r.built === 'sketch') {
        needs?.bump('fun', 12);
        if (Math.random() < 0.25) { const n = 5 + Math.floor(Math.random() * 6); save.addFish(n); say(`我畫的貓被一位阿姨用 ${n} 條小魚乾買走了！`); }
        else say('畫了一張河邊的樹，歪歪的，可是我很喜歡。');
      } else { needs?.bump('fun', 18); say(pickOne(['今天是爵士樂，大家坐在草坡上點頭。', '一群學生在演奏弦樂，好好聽。', '有人在唱老歌，旁邊的阿嬤跟著哼。'])); }
      player.setMood?.('smile', 3);
    } else if (id === 'fuhe') {
      if (r.built === 'bike') { needs?.bump('energy', 12); say('沿著新店溪騎一圈，風把耳朵吹得翻過去。'); }
      else if (r.built === 'picnic') { needs?.bump('food', 10); needs?.bump('fun', 10); say(pickOne(['鋪好野餐墊，吃一顆飯糰，看人放風箏。', '草地好軟，我在上面滾了三圈。'])); }
      else { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 20 : 8); say(night ? '對岸的台北亮起來了，河面上都是燈。' : '白天看得到對岸的大樓，晚上一定很漂亮。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'park4') {
      if (r.built === 'library') { needs?.bump('energy', 10); needs?.bump('fun', 8); say('在草坪上看一本繪本，裡面有一隻跟我很像的貓。'); }
      else if (r.built === 'skate') { needs?.bump('fun', 15); say('小朋友一圈一圈溜，我在旁邊追著跑。'); }
      else { needs?.bump('fun', 15); say('從溜滑梯滑下來，直接掉進沙坑裡。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'lehua') {
      if (r.built === 'neon') { needs?.bump('fun', 18); say(pickOne(['霓虹牌樓一閃一閃，夜市的人好多。', '牌樓下面有人在賣烤玉米，好香。'])); }
      else if (r.built === 'lantern') { needs?.bump('food', 15); needs?.bump('fun', 8); say(pickOne(['老闆給我試吃一塊雞排，燙燙的。', '燈籠底下排了好多攤，我每一攤都聞了一下。'])); }
      else { needs?.bump('food', 10); needs?.bump('energy', 10); say('坐在遮雨棚下面，慢慢吃完一碗滷味。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'bopiliao') {
      if (r.built === 'brick') { needs?.bump('energy', 12); needs?.bump('fun', 5); say('紅磚拱廊一個接一個，走起來像在老照片裡。'); }
      else if (r.built === 'books') { needs?.bump('fun', 15); say(pickOne(['翻到一本很舊的漫畫，紙都黃了。', '老闆說這本雜誌比他還老。', '書堆裡睡著一隻老貓，我不敢吵牠。'])); }
      else {
        needs?.bump('food', 8); needs?.bump('fun', 12);
        if (Math.random() < 0.3) { const n = 3 + Math.floor(Math.random() * 5); save.addFish(n); say(`抽抽樂抽中了！老闆給我 ${n} 條小魚乾。`); }
        else say('買了一顆彈珠汽水，彈珠卡在瓶口喝不到……');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'longshan') {
      if (r.built === 'pond') { needs?.bump('energy', 12); needs?.bump('fun', 8); say('錦鯉游過來張大嘴巴，以為我有飼料。'); }
      else if (r.built === 'lantern') { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 20 : 10); say(night ? '燈籠全部亮起來，紅紅的一整條路。' : '白天的燈籠也好漂亮，晚上再來看。'); }
      else { needs?.bump('fun', 16); say(pickOne(['今天演歌仔戲，阿嬤們看得好入迷。', '布袋戲的孫悟空翻了三個跟斗，好厲害！', '戲台下的板凳都坐滿了。'])); }
      player.setMood?.('smile', 3);
    } else if (id === 'ximen') {
      if (r.built === 'busker') { needs?.bump('fun', 16); say(pickOne(['有人在跳街舞，旋轉的時候帽子都沒掉。', '一個大哥哥在變氣球，變了一隻貓給我。', '街頭歌手唱了一首好老的歌。'])); }
      else if (r.built === 'poster') { needs?.bump('fun', 12); say('手繪的電影看板好大，主角的眼睛比我的頭還大。'); }
      else { needs?.bump('fun', 10); needs?.bump('energy', 5); say('踩著彩虹斑馬線跳過去，只踩紅色的。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'hotspring') {
      if (r.built === 'footbath') { needs?.bump('energy', 25); say('把腳泡進溫泉，整隻貓都軟掉了。'); }
      else if (r.built === 'egg') { needs?.bump('food', 12); needs?.bump('fun', 8); say('溫泉蛋煮好了，蛋黃軟軟的，好好吃。'); }
      else { needs?.bump('fun', 15); say(pickOne(['溪水冒著白煙，楓葉一片一片掉下來。', '木棧道走起來咚咚響，空氣裡有硫磺的味道。'])); }
      player.setMood?.('smile', 3);
    } else if (id === 'bathhouse') {
      if (r.built === 'wood') { needs?.bump('energy', 20); needs?.bump('fun', 8); say('木頭浴池好香，泡完全身暖呼呼的。'); }
      else if (r.built === 'museum') { needs?.bump('fun', 16); say(pickOne(['展櫃裡有一顆北投石，說是全世界很少見的。', '老海報上寫著「北投溫泉」，畫得好漂亮。', '以前的人用這種大木桶泡湯。'])); }
      else { needs?.bump('energy', 12); needs?.bump('fun', 8); say('坐在榻榻米上喝一杯茶，窗外是冒煙的溪。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'beitouPark') {
      if (r.built === 'pavilion') { needs?.bump('energy', 12); say('大樹下的涼亭好涼快，阿公們在下棋。'); }
      else if (r.built === 'reading') { needs?.bump('fun', 14); say('在樹下看書，看到一半睡著了。'); }
      else { needs?.bump('fun', 15); say('溪溝的水是暖的！我把腳伸進去踢水。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'skywalk') {
      if (r.built === 'glass') { needs?.bump('fun', 15); say('從空中步道往上看，101 好高好高。'); }
      else if (r.built === 'green') { needs?.bump('energy', 15); say('步道兩邊都是植物，像走在樹梢上。'); }
      else { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 22 : 10); say(night ? '燈光從藍色變成粉紅色，一路變到百貨公司門口。' : '白天看不出來，晚上這條步道會變色吧？'); }
      player.setMood?.('smile', 3);
    } else if (id === 'elephant') {
      if (r.built === 'stairs') { needs?.bump('energy', 18); say('爬了好多階，喘吁吁，可是好舒服。'); }
      else if (r.built === 'deck') { needs?.bump('fun', 18); say('從觀景台看出去，101 就在眼前，整個台北都在腳下。'); }
      else {
        needs?.bump('fun', 15);
        if (Math.random() < 0.25) { const n = 6 + Math.floor(Math.random() * 6); save.addFish(n); say(`拍到 101 剛好亮燈的那一刻，有人用 ${n} 條小魚乾買我的照片！`); }
        else say('架好相機拍 101，大家都在等它亮燈。');
      }
      player.setMood?.('smile', 3);
    } else if (id === 'village44') {
      if (r.built === 'market') { needs?.bump('food', 10); needs?.bump('fun', 10); say(pickOne(['眷村市集有人在賣手工饅頭，熱熱的。', '市集的阿姨送我一小塊蔥油餅。'])); }
      else if (r.built === 'craft') {
        needs?.bump('fun', 14);
        if (Math.random() < 0.3) { const it = pickOne(['手寫明信片', '紙摺小船', '小貝殼']); save.addItem(it, 1); say(`文創小店的老闆送我一個${it}。`); }
        else say('老房子裡的小店，每一間都好可愛。');
      } else { needs?.bump('fun', 16); say(pickOne(['老照片裡的爺爺們好年輕。', '牆上寫著眷村的故事，以前這裡住了好多人家。'])); }
      player.setMood?.('smile', 3);
    } else if (id === 'plaza') {
      if (r.built === 'stage') { needs?.bump('fun', 18); say(pickOne(['舞台上有人在唱歌，大家跟著揮手。', '今天是樂團表演，鼓聲咚咚咚。'])); }
      else if (r.built === 'tree') { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 20 : 10); say(night ? '大樹上的燈全部亮了，好像下了一場星星雨。' : '好大一棵樹，晚上亮燈一定很美。'); }
      else { needs?.bump('fun', 16); say('噴泉跟著音樂跳舞，水花噴到我的鼻子上。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'hongludi') {
      if (r.built === 'stairs') { needs?.bump('energy', 18); say('一階一階爬上去，土地公廟的屋頂越來越近。'); }
      else if (r.built === 'tea') { needs?.bump('energy', 10); needs?.bump('fun', 10); say(pickOne(['奉茶的阿伯倒了一杯青草茶給我，涼涼的。', '坐在奉茶亭休息，聽爬山的人聊天。'])); }
      else { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 22 : 8); say(night ? '整個雙北的燈都亮了，好像打翻了一盒金粉。' : '白天看得到好遠，晚上再來看夜景。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'huaxin') {
      if (r.built === 'market') { needs?.bump('food', 15); needs?.bump('fun', 6); say(pickOne(['吃了一碗魚湯麵，酸酸辣辣的。', '老闆娘給我試吃一塊椰子糕。', '烤餅剛起鍋，好香。'])); }
      else if (r.built === 'tea') { needs?.bump('energy', 12); needs?.bump('fun', 8); say('奶茶從好高的地方倒下來，一滴都沒灑出去！'); }
      else { needs?.bump('fun', 16); say('廣場的小朋友在潑水，我也被潑到了……'); }
      player.setMood?.('smile', 3);
    } else if (id === 'zhPark') {
      if (r.built === 'dance') { needs?.bump('energy', 14); say('跟著阿姨們跳土風舞，一二三、轉圈圈。'); }
      else if (r.built === 'pond') { needs?.bump('fun', 14); say(pickOne(['蜻蜓停在荷葉上，我屏住呼吸。', '池子裡有好多蝌蚪，快變青蛙了。'])); }
      else { needs?.bump('fun', 15); say('從溜滑梯滑下來，跳進圓圓的爬網裡。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'bitan') {
      if (r.built === 'lights') { const night = clock.hour >= 18 || clock.hour < 5; needs?.bump('fun', night ? 20 : 8); say(night ? '吊橋的燈倒映在潭面上，晃啊晃的。' : '白天的吊橋白白的，晚上燈亮了一定更漂亮。'); }
      else { needs?.bump('fun', 16); say(pickOne(['踩著天鵝船划了一圈，腿好痠。', '天鵝船划到吊橋下面，抬頭看好高。'])); }
      player.setMood?.('smile', 3);
    } else if (id === 'xdOld') {
      if (r.built === 'tea') { needs?.bump('energy', 12); needs?.bump('fun', 8); say('包種茶好香，有一點花的味道。'); }
      else if (r.built === 'snack') { needs?.bump('food', 14); needs?.bump('fun', 6); say('炸粿脆脆的，配一碗米苔目剛剛好。'); }
      else { needs?.bump('fun', 15); say('以前過河都要坐渡船，船夫一撐竿就到對岸了。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'hemei') {
      if (r.built === 'stairs') { needs?.bump('energy', 16); say('木頭階梯一路往上，樹上的松鼠一直看我。'); }
      else if (r.built === 'deck') { needs?.bump('fun', 16); say('從平台看下去，碧潭綠綠的，吊橋小小的。'); }
      else {
        needs?.bump('fun', 12);
        if (Math.random() < 0.3) { const it = pickOne(['落葉', '樹枝', '小貝殼']); save.addItem(it, 1); say(`在步道邊找到一隻獨角仙！旁邊還撿到一個${it}。`); }
        else say(pickOne(['放大鏡下的螞蟻搬著一片葉子。', '找到一隻好大的竹節蟲，像一根樹枝。']));
      }
      player.setMood?.('smile', 3);
    } else if (id === 'gongguan') {
      if (r.built === 'deck') { needs?.bump('energy', 12); needs?.bump('fun', 8); say('坐在河邊的木平台，看騎車的人一台一台過去。'); }
      else if (r.built === 'music') { needs?.bump('fun', 18); say(pickOne(['今天是學生樂團，鼓打得好大聲。', '河邊有人在唱民歌，大家跟著拍手。'])); }
      else { needs?.bump('energy', 15); say('單車驛站的大哥給我一杯水，說前面就是公館了。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'memorial') {
      if (r.built === 'stage') { needs?.bump('fun', 18); say(pickOne(['廣場上有人在跳街舞，好多人圍著看。', '今天是國樂團，二胡拉得好好聽。'])); }
      else if (r.built === 'flowers') { needs?.bump('fun', 16); say('一整片花海，我在花中間拍了一張照片。'); }
      else { needs?.bump('energy', 10); needs?.bump('fun', 10); say('風箏飛好高，我一直追著線跑。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'guling') {
      if (r.built === 'books') {
        needs?.bump('fun', 15);
        if (Math.random() < 0.3) { const it = pickOne(['手寫明信片', '紙摺小船']); save.addItem(it, 1); say(`舊書裡夾著一張${it}，老闆說送我。`); }
        else say(pickOne(['翻到一本好舊的童話書，插畫好可愛。', '老闆在打瞌睡，書堆比他還高。']));
      } else if (r.built === 'theatre') { needs?.bump('fun', 16); say('小劇場在演一隻貓找家的故事，我看得好認真。'); }
      else { needs?.bump('energy', 8); needs?.bump('fun', 12); say('老闆放了一張老唱片，沙沙的聲音好溫暖。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'forest') {
      if (r.built === 'amphi') { needs?.bump('fun', 18); say(pickOne(['音樂台在演奏爵士樂，大家坐在草地上聽。', '有人在彈吉他唱歌，好放鬆。'])); }
      else if (r.built === 'pond') { needs?.bump('energy', 10); needs?.bump('fun', 10); say('鷺鷥站在池邊一動也不動，好像在比賽誰先眨眼。'); }
      else { needs?.bump('energy', 18); say('躺在大草坪上，樹葉的影子在身上晃來晃去。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'yongkang') {
      if (r.built === 'ice') { needs?.bump('food', 12); needs?.bump('fun', 12); say('芒果冰好大一碗，吃到頭都凍住了！'); }
      else if (r.built === 'dumpling') { needs?.bump('food', 18); say('小籠包一咬湯就流出來，燙燙燙！'); }
      else { needs?.bump('energy', 14); needs?.bump('fun', 6); say('日式老屋好安靜，喝一口茶，聽外面的蟬叫。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'shida') {
      if (r.built === 'stalls') { needs?.bump('food', 15); needs?.bump('fun', 8); say(pickOne(['滷味老闆多送我一顆鳥蛋。', '燈籠底下一攤接一攤，每一攤都好香。'])); }
      else if (r.built === 'clothes') { needs?.bump('fun', 15); say('小店裡有一頂貓耳帽，好想要……'); }
      else { needs?.bump('food', 10); needs?.bump('energy', 10); say('跟大學生一起擠在長桌，吃一碗蔥油餅加蛋。'); }
      player.setMood?.('smile', 3);
    } else if (id === 'heritage') {
      if (r.built === 'teahouse') { needs?.bump('energy', 15); needs?.bump('fun', 5); say('老闆泡了一壺烏龍，小杯子喝起來剛剛好。'); }
      else if (r.built === 'museum') { needs?.bump('fun', 17); say(pickOne(['老照片裡的蘆洲都是田，還有好多鴨子。', '渡船的模型做得好細，連船槳都有。', '展櫃裡有一個以前的竹編貓籠……我才不要進去。'])); }
      else {
        const p = site.W(5, 2.6);
        needs?.bump('energy', 25);
        game.rest({ x: p.x, y: 1.1, z: p.z, action: 'loaf', mood: 'smile', line: '紅眠床好大，睡個午覺……呼……', hop: true, kind: 'rest', face: site.g.rotation.y });
        return;
      }
      player.setMood?.('smile', 3);
    } else if (id === 'garden2') {
      if (r.built === 'roses') { save.addItem(seedName('rose'), 1); say('花園的阿姨給我一包玫瑰種子。'); }
      else if (r.built === 'coop') {
        const veg = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'veg');
        const a = pickOne(veg);
        const b = pickOne(veg);
        save.addItem(CROPS[a].name, 1);
        save.addItem(CROPS[b].name, 1);
        say(`鄰居分我${CROPS[a].name}和${CROPS[b].name}，說是大家一起種的。`);
      } else {
        needs?.bump('fun', 15);
        if (Math.random() < 0.6) { const fl = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'flower' && !CROPS[k].rare); const k = pickOne(fl); save.addItem(seedName(k), 1); say(`蝴蝶停在我的鼻子上！草叢裡還撿到一包${CROPS[k].name}種子。`); }
        else say('蝴蝶飛來飛去，忍住不撲……撲了一下。');
      }
      player.setMood?.('smile', 3);
    } else if (k === 'garden') {
      if (r.built === 'beds') {
        const veg = Object.keys(CROPS).filter((k) => CROPS[k].kind === 'veg');
        const a = pickOne(veg);
        const b = pickOne(veg);
        save.addItem(seedName(a), 1);
        save.addItem(seedName(b), 1);
        say(`菜園的阿姨給我兩包種子：${CROPS[a].name}、${CROPS[b].name}。`);
      } else if (r.built === 'herb') {
        save.addItem(CROPS.basil.name, 1);
        save.addItem(CROPS.scallion.name, 1);
        say('摘了一把九層塔和青蔥，煮飯用得到。');
      } else {
        const k = pickOne(['strawberry', 'tomato', 'watermelon']);
        save.addItem(CROPS[k].name, 1);
        say(`溫室裡的${CROPS[k].name}熟了，帶一個回家！`);
      }
    }
  }
  // 公車亭 (James 2026-12-05): call the car from the bus stop and it comes straight there
  function busStopNear(p) {
    return ['bus', 'yhBus'].some((id) => !!V(id)?.built && stateOf(id) !== 'busy' && sites[id] && Math.hypot(p.x - sites[id].x, p.z - sites[id].z) < 14);
  }

  // ---- 在現場看看: a see-through version on the lot, nothing paid ----
  let trial = null; // { kind: 'opt', id, opt, group } | { kind: 'style', district, key }
  const bar = document.createElement('div');
  bar.className = 'try-bar';
  document.body.appendChild(bar);
  function ghost(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      const one = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.6; c.depthWrite = false; if (c.emissive) c.emissive.set('#1d3550'); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
      o.castShadow = false;
    });
    g.traverse((o) => { if (o.isLight) o.intensity = 0; });
  }
  const nearSite = (id, d = 90) => Math.hypot(player.pos.x - sites[id].x, player.pos.z - sites[id].z) < d;
  function endTry() {
    if (!trial) return;
    if (trial.kind === 'opt') {
      const site = sites[trial.id];
      site.g.remove(trial.group);
      trial.group.traverse((o) => o.geometry?.dispose());
      if (site.shown) site.shown.visible = true;
    } else for (const l of LOTS) if (l.district === trial.district) show(l.id);
    trial = null;
    bar.classList.remove('show');
  }
  function tryOpt(id, opt) {
    if (!sites[id]) return;
    if (!nearSite(id)) { say(`要走到「${LOT[id].name}」的預定地才看得到，地圖上有標。`); close(); return; }
    endTry();
    const site = sites[id];
    const g = modelOf(id, opt, styleOf(LOT[id].district) || 'brick');
    ghost(g);
    site.g.add(g);
    if (site.shown) site.shown.visible = false;
    trial = { kind: 'opt', id, opt, group: g };
    close();
    showBar();
  }
  function tryStyle(district, key) {
    const any = LOTS.find((l) => l.district === district && sites[l.id] && nearSite(l.id, 400));
    if (!any) { say('要在這一區附近才看得到。'); close(); return; }
    endTry();
    for (const l of LOTS) if (l.district === district && R(l.id)?.built) show(l.id, { style: key });
    trial = { kind: 'style', district, key };
    close();
    showBar();
  }
  function showBar() {
    const t = trial;
    if (t.kind === 'opt') {
      const lot = LOT[t.id];
      const keys = Object.keys(lot.opts);
      bar.innerHTML = `<span>在現場看看：<b>${optName(t.id, t.opt)}</b>（${lot.name}）</span>`
        + (keys.length > 1 ? '<button class="chip" data-a="next">換下一種</button>' : '')
        + '<button class="chip" data-a="cancel">不要了</button><button class="chip buy" data-a="pick">就選這個</button>';
    } else {
      const keys = Object.keys(STREET_STYLES);
      bar.innerHTML = `<span>整區換成：<b>${STREET_STYLES[t.key].name}</b>（看看蓋好的地方）</span>`
        + (keys.length > 1 ? '<button class="chip" data-a="next">換下一種</button>' : '')
        + '<button class="chip" data-a="cancel">不要了</button><button class="chip buy" data-a="pick">就用這個</button>';
    }
    bar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'cancel') { endTry(); say('收起來了，沒有花錢。'); return; }
        if (t.kind === 'opt') {
          const keys = Object.keys(LOT[t.id].opts);
          if (a === 'next') { tryOpt(t.id, keys[(keys.indexOf(t.opt) + 1) % keys.length]); return; }
          endTry();
          choose(t.id, t.opt);
          open(t.id);
        } else {
          const keys = Object.keys(STREET_STYLES);
          if (a === 'next') { tryStyle(t.district, keys[(keys.indexOf(t.key) + 1) % keys.length]); return; }
          endTry();
          setStyle(t.district, t.key);
        }
      };
    });
    bar.classList.add('show');
  }
  // a shop can only be in one storefront at a time
  // James 2026-12-06「玩家反應城市建設已經開過三種店 第四區域無法開店 因為都已經使用過了」: there are only
  // three kinds of shop and sixteen empty shopfronts, so a kind is now kept from repeating only inside
  // one district (each district has one shopfront, so every district can open any of the three)
  const shopTaken = (opt, id) => LOTS.find((l) => l.shop && l.id !== id && l.district === LOT[id].district && (R(l.id)?.built === opt || R(l.id)?.opt === opt));
  function choose(id, opt) {
    if (!lotOpen(LOT[id])) { say(`${LOT[id].name}還沒開放：${lotWhy(LOT[id])}。`); return; }
    if (LOT[id].shop && shopTaken(opt, id)) { say(`${SHOP_POOL[opt].name}已經在「${shopTaken(opt, id).name}」了。`); return; }
    const r = recOf(id);
    if (r.due != null || r.queued) { say('已經在等開工了，不能換。'); return; }
    if (r.built === opt) { say(`現在就是${optName(id, opt)}。`); return; }
    if (phaseOf(id) > 0 && r.opt !== opt) { say(`第 1 期已經照「${optName(id, r.opt)}」蓋了，後面幾期要一樣。`); return; }
    r.opt = opt;
    persist();
    show(id);
  }

  // ---- the panel ----
  let view = null; // null: every lot; 'style'; or a lot id
  let notice = '';
  let tab = 'city'; // the top segment: 'city', 'mrt' or an added tab 'x:<key>'
  let cityD = null; // the district the 城市 segment was on (null: the overview)
  let district = null; // which district the panel shows (null: the 城市 overview) the panel shows // why the last button did nothing, shown at the top of the panel
  const tell = (t) => { notice = t; say(t); render(); };
  const list = panel.querySelector('.list');
  const tabsEl = panel.querySelector('.tabs');
  const foot = panel.querySelector('footer');
  panel.querySelector('.close').onclick = () => close();
  // (thumbnails leave the flat ground out, so the thing itself fills the picture)
  const optPic = (id, opt) => snap(isM(LOT[id]) ? `civic:${id}:${opt}:${themeOf(id)}` : `civic:${id}:${opt}`, () => bare(modelOf(id, opt, isM(LOT[id]) ? themeOf(id) : 'brick', false)), { angle: 0.6, tilt: 0.45, pad: 1.1 });
  const themePic = (key) => snap(`mrtTheme:${key}`, () => bare(modelOf('mrt_xikun', 'glass', key, false)), { angle: 0.6, tilt: 0.45, pad: 1.1 });
  const stylePic = (key) => snap(`civicStyle:${key}`, () => styleSample(key), { angle: 0.5, tilt: 0.5, pad: 1.1 });
  const barHtml = (now, goal) => `<span class="civic-bar"><i style="width:${Math.round((now / Math.max(1, goal)) * 100)}%"></i></span>`;
  // 前往 (James 2026-12-05): one small button on each lot takes 小咪 there. Far away on foot she
  // gets in the car and drives on autopilot, and the drive can be skipped like the way to work.
  const goBtn = (id) => (go && sites[id] ? [['📍 前往', () => { close(); go({ name: LOT[id].name.replace(/（.*）/, ''), x: sites[id].x, z: sites[id].z }); }, false]] : []);
  function row(title, desc, buttons, pic = null) {
    const li = document.createElement('li');
    li.className = `shop-item${pic !== null ? ' with-thumb' : ''}`;
    li.innerHTML = `${pic !== null ? img(pic) : ''}<div><b>${title}</b><small>${desc}</small></div>`;
    const box = document.createElement('span');
    box.className = 'btns';
    for (const [label, fn, primary, off] of buttons) {
      const b = document.createElement('button');
      b.className = `chip${primary ? ' buy' : ''}`;
      b.textContent = label;
      b.disabled = !!off;
      b.onclick = fn;
      box.appendChild(b);
    }
    li.appendChild(box);
    list.appendChild(li);
    return li;
  }
  // James 2026-12-06「城市建設的UI優化 一下 可以利用展開收合 目前常常誤觸切換風格 但誤觸就只能募資」: the
  // versions of a lot and the street styles are folded rows. Folded, a row shows its name, picture
  // and price; a tap on it opens it (and folds the one open before) to show what it is and its
  // buttons, so nothing is picked by a stray tap on a list being scrolled
  let openKey = null;
  function foldRow(key, title, summary, desc, buttons, pic = null) {
    const on = openKey === key;
    const li = row(`<span class="fold-caret">${on ? '▾' : '▸'}</span> ${title}`, on ? desc : summary, on ? buttons : [], pic);
    li.classList.add('fold-row');
    if (on) li.classList.add('open');
    li.querySelector('div').onclick = () => { openKey = on ? null : key; render(); };
    if (pic !== null) li.querySelector('img')?.addEventListener('click', () => { openKey = on ? null : key; render(); });
    return li;
  }
  // a pick that costs something or can't be taken back asks first
  async function sure(title, text, fn, ok = '確定', cancel = '先不要') {
    if (await confirmBox({ title, text, ok, cancel })) fn();
  }
  // taking a pick back (James 2026-12-06): what was donated to it comes back in full; a built
  // place stays as it is
  function unpick(id) {
    const r = recOf(id);
    if (r.due != null || r.queued || phaseOf(id) > 0 || !r.opt || r.opt === r.built) return;
    const back = r.paid || 0;
    if (back) save.addFish(back);
    r.paid = 0;
    if (r.built) r.opt = r.built; else delete r.opt;
    persist();
    show(id);
    say(back ? `取消了，捐的 ${back} 條退回來了。` : '取消了。');
    render();
  }
  function status(id) {
    const r = R(id);
    const s = stateOf(id);
    if (s === 'busy' && r.upgrading) return `🚧 擴建中：Lv${levelOf(id) + 1}「${SHELTER_LEVELS[levelOf(id)]}」，${whenDone(r.due)}完工（趕工 ${rushCost(id)} 條就馬上好）`;
    if (s === 'busy') return `🚧 施工中：${optName(id, r.opt)}，${whenDone(r.due)}完工（趕工 ${rushCost(id)} 條就馬上好）`;
    if (s === 'queued') return `⏳ 募滿了，這一區已經有兩項在蓋，等其中一項做完就開工（${optName(id, r.opt)}）`;
    if (s === 'funding') return `${phaseText(id)}募資中：${optName(id, r.opt)} ${barHtml(r.paid, priceOf(id))}${r.paid} / ${priceOf(id)} 條`;
    if (s === 'rebuildFund') return `改建募資中：${optName(id, r.opt)} ${barHtml(r.paid, priceOf(id))}${r.paid} / ${priceOf(id)} 條`;
    if (s === 'built') return `✅ ${optName(id, r.built)}${LOT[id].levels ? `・Lv${levelOf(id)}「${SHELTER_LEVELS[levelOf(id) - 1]}」` : ''}・${LOT[id].effect}`;
    if (isM(LOT[id]) && !lotOpen(LOT[id])) return `🔒 ${lotWhy(LOT[id])}・售價 ${fishOf(id)} 條`;
    if (LOT[id].last && !lotOpen(LOT[id])) return `🔒 ${lotWhy(LOT[id])}才開放・售價 ${fishOf(id)} 條・${LOT[id].effect}`;
    if (LOT[id].phases) return `分 ${LOT[id].phases.length} 期：${LOT[id].phases.map((q) => `${Math.ceil(q.fish * disc(id))} 條／${spanText(q.fish, q.days)}`).join('、')}・${LOT[id].effect}`;
    return `售價 ${fishOf(id)} 條・工期 ${spanText(LOT[id].fish, LOT[id].days)}・${LOT[id].effect}`;
  }
  function render() {
    if (!panel.classList.contains('show')) return;
    // 城市建設介面 (James 2026-12-06「整理城市建設內的介面…區域變多時使用者的體驗也是操作簡單明瞭」, he
    // picked plan A): the top row is a fixed few segments (城市 / 縫合 / 捷運) however many districts
    // there are. 城市 opens on an overview (what is going on, my districts as cards, the next one to
    // open); a district card opens that district's page, and its street style lives on that page.
    const segs = [['city', '🏙 城市', tab === 'city']];
    for (const t of extTabs) { const lb = t.label(); if (lb) segs.push([`x:${t.key}`, lb, tab === `x:${t.key}`]); }
    segs.push(['mrt', `${districtOpen('mrt') ? '' : '🔒'}${DISTRICTS.mrt.name}`, tab === 'mrt']);
    tabsEl.classList.add('civic-seg');
    tabsEl.innerHTML = segs.map(([k, n, on]) => `<button class="chip tab${on ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
    tabsEl.querySelectorAll('button').forEach((b) => {
      b.onclick = () => { const k = b.dataset.k; notice = ''; openKey = null; if (k === tab && k === 'city') { district = null; view = null; } else goTab(k); render(); list.scrollTop = 0; };
    });
    list.innerHTML = '';
    if (notice) row(`⚠️ ${notice}`, '', [['知道了', () => { notice = ''; render(); }, false]]);
    const ext = tab.startsWith('x:') && extTabs.find((t) => `x:${t.key}` === tab);
    if (ext) {
      ext.render({ row, tell, rerender: render, go: (d) => { close(); go?.(d); } });
      if (foot) foot.textContent = ext.foot || '';
      return;
    }
    if (district == null) { renderOverview(); return; }
    if (foreignD(district) && !(view && LOT[view] && personal(view))) {
      if (view === 'style') { row(`${DISTRICTS[district].name}的街道風格由${ownerName(district)}決定`, `現在是「${STREET_STYLES[styleOf(district)]?.name || '紅磚老街'}」。`, [['返回', () => { view = null; render(); }, false]]); return; }
      renderForeign();
      return;
    }
    if (district === 'mrt' && !districtOpen('mrt') && view == null) row(`🔒 ${DISTRICTS.mrt.full}還沒開放`, `開放條件：${needParts('mrt').map((q) => `${q.ok ? '✅' : '⬜'} ${q.text}`).join('<br>')}<br>現在可以先看看每一站有哪些樣子。`, []);
    const st = styleOf(district);
    if (view === 'style' && district === 'mrt') {
      row(`現在：${MRT_THEMES[st].name}`, `每一座我蓋的車站出入口都是這個主題。換主題要 ${MRT_THEME_COST} 條，馬上換好。`, [['返回', () => { view = null; render(); }, false]], themePic(st));
      for (const [k, T] of Object.entries(MRT_THEMES)) {
        if (k === st) continue;
        foldRow(`theme:${k}`, T.name, `換成這個 ${MRT_THEME_COST} 條・點開看看`, T.desc, [[`換成這個（${MRT_THEME_COST} 條）`, () => sure(`捷運站都換成「${T.name}」？`, `要花 ${MRT_THEME_COST} 條，我蓋的每一座車站馬上換好。`, () => setMrtTheme(k), '換'), true, !districtOpen('mrt')]], themePic(k));
      }
      if (foot) foot.textContent = '站內主題是捷運路網規劃的時候選的，之後隨時可以花小魚乾換。';
      return;
    }
    if (view === 'style') {
      const s = CV().style[district] || {};
      const wait = s.key ? (s.since || 0) + STYLE_EVERY - clock.day : 0;
      row(st ? `現在：${STREET_STYLES[st].name}` : '還沒選風格', s.next ? `🚧 第 ${dayOfDue(s.next.due)} 天早上 7 點換成「${STREET_STYLES[s.next.key].name}」` : st ? `換風格要 ${styleCost(district)} 條（已完成建設總價的 20%），工期 ${STYLE_DAYS} 天，${wait > 0 ? `還要 ${wait} 天才能再換` : '30 天能換一次'}。` : '第一次選免費。整區的鋪面、路燈和顏色都會照這個風格。', [['返回', () => { view = null; render(); }, false]]);
      for (const [k, S] of Object.entries(STREET_STYLES)) {
        const using = st === k;
        if (using) { row(`✅ ${S.name}`, S.desc, [], stylePic(k)); continue; }
        foldRow(`style:${district}:${k}`, S.name, st ? `換成這個 ${styleCost(district)} 條・點開看看` : '第一次選免費・點開看看', S.desc, [
          ['在現場看看', () => (builtIn(district).length ? tryStyle(district, k) : tell('這一區還沒有蓋好的地方，風格要等蓋好一塊地才看得出來。可以先看縮圖。')), false],
          [st ? `換成這個（${styleCost(district)} 條）` : '就用這個', () => sure(st ? `把${DISTRICTS[district].name}換成「${S.name}」？` : `${DISTRICTS[district].name}用「${S.name}」？`, st ? `要花 ${styleCost(district)} 條，工期 ${STYLE_DAYS} 天，換了之後 30 天內不能再換。` : `整區的鋪面、路燈和顏色都會照這個風格。第一次免費，之後要換要花錢，30 天才能換一次。`, () => setStyle(district, k), st ? '換' : '就用這個'), true, !!s.next],
        ], stylePic(k));
      }
      if (!builtIn(district).length) row('', '「在現場看看」要等這一區有蓋好的地方才看得出來。', []);
      if (foot) foot.textContent = '整區的鋪面、路燈和顏色都照街道風格。第一次選免費，之後換要花小魚乾。';
      return;
    }
    if (view && LOT[view] && isM(LOT[view]) && foreignLot(view)) {
      const lot = LOT[view];
      const v = V(view);
      const who = lotOwner(lot);
      const fs = stateOf(view);
      row(lot.name, fs === 'busy' ? `🚧 ${who}正在蓋：${optName(view, v.opt)}` : fs === 'built' ? `✅ ${optName(view, v.built)}・捐贈：${who}・${lot.effect}` : (mrtMine(lot) ? `這一站${who}先開始蓋了。蓋好之後我也能搭。` : `這一站在${who}的路線上，要由${who}來蓋。蓋好之後我也能搭。`), [['返回', () => { view = null; render(); }, false], ...goBtn(view)], optPic(view, v?.built || v?.opt || 'glass'));
      return;
    }
    if (view && LOT[view]) {
      const id = view;
      const lot = LOT[id];
      const r = R(id) || {};
      const s = stateOf(id);
      row(`${lot.name}`, status(id), [['返回', () => { view = null; render(); }, false], ...goBtn(id), ...(s === 'busy' ? [[`🔨 趕工 ${rushCost(id)} 條`, () => rush(id), true]] : [])], optPic(id, r.built || r.opt || Object.keys(lot.opts)[0]));
      if (afterOf(id)) row(afterText(id), '走到那裡就能做，做完有小魚乾和高市長的好感。', goBtn(id));
      if (!st) row('先選街道風格', '這一區還沒有風格。第一次選免費，選好才能開始捐。', [['去選', () => { view = 'style'; render(); }, true]]);
      if (s === 'funding' || s === 'rebuildFund') {
        const need = priceOf(id) - r.paid;
        const have = Math.floor(save.data.fish || 0);
        row(`捐給：${optName(id, r.opt)}`, `還差 ${need} 條（身上 ${have} 條）`, [
          ['捐 10', () => donate(id, 10), false],
          ['捐 50', () => donate(id, 50), false],
          [`補足 ${need}`, () => donate(id, need), true],
          ...(phaseOf(id) > 0 ? [] : [[s === 'rebuildFund' ? '取消改建' : '取消', () => sure(s === 'rebuildFund' ? `不改成「${optName(id, r.opt)}」了？` : `不蓋「${optName(id, r.opt)}」了？`, r.paid ? `已經捐的 ${r.paid} 條會全部退回來。` : '還沒捐錢，取消就好。', () => unpick(id), '確定取消'), false]]),
        ]);
      }
      const nx = nextLevel(id);
      if (nx && s === 'built') {
        const lv = levelOf(id);
        const need = nx.fish - (r.upPaid || 0);
        row(`擴建到 Lv${lv + 1}：${SHELTER_LEVELS[lv]}`, `${lv === 1 ? '可以照顧街上受傷、生病的小動物，招牌動物也會住進來。' : '可以認養招牌動物回家，還會開「愛心小舖」，賣動物區的擺飾。'}<br>${barHtml(r.upPaid || 0, nx.fish)}${r.upPaid || 0} / ${nx.fish} 條・工期 ${spanText(nx.fish, nx.days)}`, [
          ['捐 50', () => upgrade(id, 50), false],
          [`補足 ${need}`, () => upgrade(id, need), true],
        ]);
      }
      const locked = s === 'busy' || s === 'queued';
      // a built place: its other versions sit under one folded heading, so the list is mostly the
      // place itself and a change has to be looked for
      const changing = !!r.built && r.opt && r.opt !== r.built;
      if (r.built && !locked && !changing) {
        const on = openKey === `chg:${id}` || String(openKey).startsWith(`opt:${id}:`);
        const li = row(`<span class="fold-caret">${on ? '▾' : '▸'}</span> 🔧 換成別的樣子`, `改建是半價（${Math.ceil(Math.ceil(lot.fish / 2) * disc(id))} 條）。${on ? '' : '點開看看。'}`, []);
        li.classList.add('fold-row');
        li.querySelector('div').onclick = () => { openKey = on ? null : `chg:${id}`; render(); };
        if (!on) return;
      }
      for (const [k, o] of Object.entries(lot.opts)) {
        const isBuilt = r.built === k;
        const isPick = r.opt === k && !isBuilt;
        const label = isBuilt ? '✅ 現在的樣子' : isPick ? '⭐ 正在募資' : '';
        const price = r.built ? `改成這個 ${Math.ceil(Math.ceil(lot.fish / 2) * disc(id))} 條（半價）` : lot.phases ? `分 ${lot.phases.length} 期，共 ${fishOf(id)} 條` : `售價 ${fishOf(id)} 條`;
        const taken = lot.shop && !isBuilt && !isPick ? shopTaken(k, id) : null;
        const days = lot.phases && !r.built ? lot.phases.map((q) => spanText(q.fish, q.days)).join('＋') : spanText(r.built ? Math.ceil(lot.fish / 2) : lot.fish, lot.days);
        const fixed = isBuilt || locked || taken || (phaseOf(id) > 0 && r.opt !== k);
        if (fixed || isPick) {
          row(`${o.name}${label ? `　${label}` : ''}`, `${o.desc}<br>${taken ? `已經開在「${taken.name}」了` : `${price}・工期 ${days}`}`, fixed ? [] : [['在現場看看', () => tryOpt(id, k), false]], optPic(id, k));
          continue;
        }
        const pick = () => { choose(id, k); list.scrollTop = 0; openKey = null; if (!isM(lot) && !styleOf(lot.district) && R(id)?.opt === k) tell(`選好${o.name}了。捐款前要先選這一區的街道風格，按上面的「去選」。`); else render(); };
        foldRow(`opt:${id}:${k}`, o.name, `${price}・點開看看`, `${o.desc}<br>${price}・工期 ${days}`, [
          ['在現場看看', () => tryOpt(id, k), false],
          [r.built ? '改成這個' : r.opt ? '改選這個' : '選這個', () => (r.built ? sure(`把${lot.name}改成「${o.name}」？`, `改建要 ${Math.ceil(Math.ceil(lot.fish / 2) * disc(id))} 條（半價），捐滿就開工；捐滿之前都可以取消，捐的錢會退回來。`, pick, '改建') : pick()), true],
        ], optPic(id, k));
      }
      if (r.opt && r.opt !== r.built && !locked) row('', '捐滿之前都可以換成別的樣子，已經捐的錢會留著。', []);
      return;
    }
    if (district === 'mrt' && mrtView) {
      mrtView({ list, row, open: (id) => { view = id; openKey = null; render(); }, status, stateOf, lotOpen, lotWhy, foreignLot, goBtn, rush, rushCost, lotOwner });
      if (foot) foot.textContent = '每一站可以挑出入口的樣子，捐滿就開工；同一條線上相鄰的兩站都蓋好，那一段隔天早上 7 點通車。完工會發 10% 紅包。';
      return;
    }
    renderDistrict();
  }
  // ---- 共享世界 (shared.js) ----
  // what this player has standing (or being built) in the given districts, for the world record
  function mineFor(ds) {
    const lots = {};
    const styles = {};
    for (const d of ds) {
      if (CV().style[d]?.key) styles[d] = CV().style[d].key;
      for (const l of LOTS) {
        if (!(isM(l) ? areasOf(l).includes(d) : l.district === d) || personal(l.id)) continue;
        const r = R(l.id);
        if (!r || (!r.built && r.due == null)) continue;
        lots[l.id] = { b: r.built || null, lv: r.built && l.levels ? r.level || 1 : 0, busy: r.due != null ? r.opt || r.built : null };
      }
    }
    // (stations go by line, not district: every one this player has, wherever it stands)
    for (const l of LOTS) {
      if (!isM(l) || lots[l.id]) continue;
      const r = R(l.id);
      if (r && (r.built || r.due != null)) lots[l.id] = { b: r.built || null, lv: 0, busy: r.due != null ? r.opt || r.built : null };
    }
    // (開區保護) how far this player's guard has run, for the other player's game to read
    if (Object.keys(lots).some((id) => LOT[id]?.kind === 'mrt')) styles.mrt = mrtTheme();
    for (const g of Object.keys(GUARD)) if (ds.includes(g)) { const k = guardDay(g); if (k != null) lots._guard = { d: g, n: k }; }
    return { lots, styles };
  }
  // the districts this save has already put money into (the world's maker owns them from the start)
  function myDistricts() {
    return [...new Set(LOTS.filter((l) => !personal(l.id) && !isM(l) && R(l.id) && (R(l.id).built || R(l.id).paid > 0 || R(l.id).due != null || R(l.id).queued || R(l.id).phase)).map((l) => l.district))];
  }
  // a save joining somebody's world must not have built in the city yet (its districts would clash)
  const canJoin = () => (myDistricts().length ? '這個存檔已經在城市捐過建設了。加入朋友的世界要用新的存檔（新的 Google 帳號從頭開始）。' : '');
  // the other player's builds changed: redraw the lots whose look changed
  const shownAs = {};
  function refreshShared() {
    fview = {};
    for (const id of Object.keys(sites)) {
      const v = V(id);
      const k = `${foreignLot(id)}|${v?.built || ''}|${v?.level || 0}|${v?.busy || ''}|${isM(LOT[id]) ? themeOf(id) : styleOf(LOT[id].district) || ''}|${shared?.online?.() || ''}`;
      if (shownAs[id] === k) continue;
      const first = !(id in shownAs);
      shownAs[id] = k;
      if (!first) show(id);
    }
    render();
  }
  // the first payment into a district nobody has yet makes it this player's (shared.js claim)
  function claimFirst(lot, again) {
    if (!shared?.active || personal(lot.id)) return false;
    // (a station goes by its lines, whoever's district it stands in: no district to register)
    if (isM(lot)) {
      if (!foreignLot(lot.id)) return false;
      tell(mrtMine(lot) ? `${lot.name}已經是${lotOwner(lot)}在蓋了，可以搭，但不能再蓋一座。` : `${lot.name}在${lotOwner(lot)}的路線上，要由${lotOwner(lot)}來蓋；蓋好之後我也能搭。`);
      return true;
    }
    const d = lot.district;
    if (shared.mine(d)) return false;
    const name = DISTRICTS[d].name;
    if (foreignD(d)) { tell(`${name}是${ownerName(d)}的區，可以逛、可以用，但不能蓋。`); return true; }
    if (guardedOut(d)) { const g = guardOf(d); tell(`${name}是${DISTRICTS[g].name}玩家（${ownerName(g)}）的保護區，還有 ${GUARD_DAYS - guardDay(g)} 天才能登記。`); return true; }
    tell(`正在登記${name}……`);
    shared.claim(d).then((ok) => {
      if (ok) { notice = ''; say(`${name}登記成我的區了！以後只有我能在這裡蓋。`); again(); return; }
      if (foreignD(d)) tell(`${name}剛剛被${ownerName(d)}登記走了，可以逛、可以用，但不能蓋。`);
      else tell(`沒辦法登記${name}：要登入 Google 並連上網路，才能開始蓋共享世界裡的新區。`);
    });
    return true;
  }

  // ---- 城市總覽 / 區域頁 (James 2026-12-06, plan A) ----
  const TAIPEI = ['shilin', 'datong', 'zhongshan', 'wanhua', 'beitou', 'xinyi', 'zhongzheng', 'daan', 'jingmei', 'muzha'];
  const realDs = () => Object.keys(DISTRICTS).filter((d) => d !== 'mrt');
  const lotsIn = (d) => LOTS.filter((l) => l.district === d);
  const goingOn = (id) => {
    if (foreignLot(id)) return false;
    const s = stateOf(id);
    if (s === 'busy' || s === 'queued' || s === 'funding' || s === 'rebuildFund' || afterOf(id)) return true;
    const r = R(id);
    return !!(r?.built && nextLevel(id) && (r.upPaid || 0) > 0);
  };
  const shortState = (id) => {
    const r = R(id);
    const s = stateOf(id);
    if (s === 'busy') return `🚧 ${r.upgrading ? '擴建中' : `施工中：${optName(id, r.opt)}`}，${whenDone(r.due)}完工`;
    if (s === 'queued') return `⏳ 募滿了，等這一區前面的工程做完就開工`;
    if (s === 'funding' || s === 'rebuildFund') return `${s === 'rebuildFund' ? '改建' : phaseText(id)}募資中：${optName(id, r.opt)} ${barHtml(r.paid, priceOf(id))}${r.paid} / ${priceOf(id)} 條`;
    if (afterOf(id)) return afterText(id);
    if (r?.built && nextLevel(id)) return `擴建募資中 ${barHtml(r.upPaid || 0, nextLevel(id).fish)}${r.upPaid || 0} / ${nextLevel(id).fish} 條`;
    return '';
  };
  const openLot = (id) => { if (isM(LOT[id])) goTab('mrt'); else { tab = 'city'; district = LOT[id].district; } view = id; openKey = null; render(); list.scrollTop = 0; };
  const openD = (d) => { district = d; cityD = d; view = null; openKey = null; render(); list.scrollTop = 0; };
  function goTab(k) {
    if (tab === 'city') cityD = district;
    tab = k;
    view = null;
    district = k === 'city' ? cityD : k === 'mrt' ? 'mrt' : district;
  }
  function heading(text, right = '') {
    const li = document.createElement('li');
    li.className = 'civic-h';
    li.innerHTML = `<span>${text}</span><span>${right}</span>`;
    list.appendChild(li);
  }
  function foldHead(key, text, n) {
    const on = openKey === key;
    const li = document.createElement('li');
    li.className = 'civic-fold';
    li.innerHTML = `<span><span class="fold-caret">${on ? '▾' : '▸'}</span> ${text}（${n}）</span>`;
    li.onclick = () => { openKey = on ? null : key; render(); };
    list.appendChild(li);
    return on;
  }
  // a district as a small card: name, how much is built, its street style, a red dot for what is going on
  function cards(ds) {
    const li = document.createElement('li');
    li.className = 'civic-cards';
    for (const d of ds) {
      const all = lotsIn(d).filter((l) => !personal(l.id));
      const done = all.filter((l) => V(l.id)?.built).length;
      const dot = all.filter((l) => goingOn(l.id)).length;
      const open = districtOpen(d);
      const st = styleOf(d);
      const sub = foreignD(d) ? `${ownerName(d)}的區` : !open ? `🔒 ${needParts(d).filter((q) => q.ok).length} / ${needParts(d).length} 個條件` : done === all.length && all.length ? '全部完成 🎉' : st ? STREET_STYLES[st]?.name || '' : '還沒選風格';
      const b = document.createElement('button');
      b.className = `civic-card${open ? '' : ' locked'}`;
      b.innerHTML = `${dot ? `<i class="dot">${dot}</i>` : ''}<b>${starterD(d) ? '🌱' : foreignD(d) ? '👥' : ''}${DISTRICTS[d].name}</b><small>${done} / ${all.length}・${sub}</small>${barHtml(done, all.length)}`;
      b.onclick = () => openD(d);
      li.appendChild(b);
    }
    list.appendChild(li);
  }
  function renderOverview() {
    // what is going on: building, raising money, a 完工任務 waiting, each with its button
    const now = LOTS.filter((l) => goingOn(l.id));
    heading('正在進行', now.length ? String(now.length) : '');
    if (!now.length) row('現在沒有在蓋的東西', '點下面的區域，挑一塊地開始捐吧。', []);
    for (const l of now) {
      const id = l.id;
      const s = stateOf(id);
      const r = R(id);
      const where = isM(l) ? '🚇 ' : `${DISTRICTS[l.district].name}・`;
      const btn = s === 'busy' ? [[`🔨 趕工 ${rushCost(id)}`, () => rush(id), false]] : afterOf(id) ? goBtn(id) : (s === 'funding' || s === 'rebuildFund') ? [['捐款', () => openLot(id), true]] : r?.built && nextLevel(id) ? [['捐款', () => openLot(id), true]] : [];
      const li = row(`${where}${l.name}`, shortState(id), btn, optPic(id, r?.opt || r?.built || Object.keys(l.opts)[0]));
      li.classList.add('civic-now');
      li.querySelector('div').onclick = () => openLot(id);
    }
    const mine = realDs().filter((d) => !foreignD(d) && districtOpen(d));
    const groups = [['新北市', mine.filter((d) => !TAIPEI.includes(d))], ['台北市', mine.filter((d) => TAIPEI.includes(d))]].filter((g) => g[1].length);
    groups.forEach(([name, ds], i) => { heading(i ? '' : '我的區域', name); cards(ds); });
    // the next districts to open: the closest ones (most conditions met) stay out, the rest fold away
    const shut = realDs().filter((d) => !foreignD(d) && !districtOpen(d));
    const score = (d) => { const q = needParts(d); return q.filter((x) => x.ok).length / Math.max(1, q.length); };
    const next = shut.filter((d) => !guardedOut(d)).sort((a, b) => score(b) - score(a)).slice(0, 2);
    if (next.length) {
      heading('快開放了');
      for (const d of next) {
        const q = needParts(d);
        const left = q.filter((x) => !x.ok);
        const li = row(`🔒 ${DISTRICTS[d].name}`, `${barHtml(q.length - left.length, q.length)}${q.length - left.length} / ${q.length} 個條件・還差：${left.map((x) => x.text).join('、')}`, [['看看', () => openD(d), false]]);
        li.classList.add('civic-now');
      }
    }
    const rest = shut.filter((d) => !next.includes(d));
    if (rest.length && foldHead('ov:shut', '🔒 還沒開放的區', rest.length)) cards(rest);
    const theirs = realDs().filter((d) => foreignD(d));
    if (theirs.length && foldHead('ov:theirs', `👥 ${shared?.partner?.name || '朋友'}的區`, theirs.length)) cards(theirs);
    if (foot) foot.textContent = '每塊地可以挑想要的樣子，捐滿就開工；同一區可以同時蓋兩塊，300 條以下當天晚上就好，也可以付錢趕工。完工會發 10% 紅包。';
  }
  const backBtn = () => ['‹ 城市', () => { district = null; cityD = null; view = null; openKey = null; render(); list.scrollTop = 0; }, false];
  function renderDistrict() {
    const all = lotsIn(district);
    const done = all.filter((l) => !personal(l.id) && V(l.id)?.built).length;
    const total = all.filter((l) => !personal(l.id)).length;
    const st = styleOf(district);
    const open = districtOpen(district);
    const head = row(`${DISTRICTS[district].name} <small class="civic-sub">${DISTRICTS[district].full !== DISTRICTS[district].name ? DISTRICTS[district].full.replace(DISTRICTS[district].name, '').replace(/[（）]/g, '') + '・' : ''}${done} / ${total}</small>`, `${barHtml(done, total)}${starterD(district) ? '🌱 起始區：一開始就開放，建設都是半價。' : ''}`, [backBtn()]);
    head.classList.add('civic-head');
    if (!open) row('🔒 還沒開放', `開放條件：<br>${needParts(district).map((q) => `${q.ok ? '✅' : '⬜'} ${q.text}`).join('<br>')}<br>現在可以先看看每塊地有哪些樣子。`, []);
    else row(`🧱 街道風格：${st ? STREET_STYLES[st].name : '還沒選'}`, st ? '整區的鋪面和路燈都照這個風格。' : '第一次選免費，選好才能開始捐。', [[st ? '換風格' : '去選', () => { view = 'style'; openKey = null; render(); list.scrollTop = 0; }, !st]], st ? stylePic(st) : null).classList.add('civic-style');
    const lotRow = (lot, extra = '') => {
      const r = R(lot.id);
      return row(lot.name, status(lot.id) + (afterOf(lot.id) ? `<br>${afterText(lot.id)}` : '') + extra, [...goBtn(lot.id), ...(stateOf(lot.id) === 'busy' ? [[`🔨 趕工 ${rushCost(lot.id)} 條`, () => rush(lot.id), false]] : []), ['看看', () => { view = lot.id; openKey = null; render(); list.scrollTop = 0; }, true]], r?.built ? optPic(lot.id, r.built) : r?.opt ? optPic(lot.id, r.opt) : optPic(lot.id, Object.keys(lot.opts)[0]));
    };
    const going = all.filter((l) => goingOn(l.id));
    const built = all.filter((l) => !going.includes(l) && stateOf(l.id) === 'built');
    const free = all.filter((l) => !going.includes(l) && !built.includes(l) && (!open || lotOpen(l)));
    const later = all.filter((l) => !going.includes(l) && !built.includes(l) && !free.includes(l));
    if (going.length) { heading('進行中'); going.forEach((l) => lotRow(l)); }
    if (free.length) { heading(open ? '可以蓋' : '這一區的地'); free.forEach((l) => lotRow(l)); }
    if (later.length) { heading('之後才能蓋'); later.forEach((l) => lotRow(l)); }
    if (built.length && foldHead(`built:${district}`, '✅ 已經蓋好', built.length)) built.forEach((l) => lotRow(l));
    if (foot) foot.textContent = '每塊地可以挑想要的樣子，捐滿就開工；同一區可以同時蓋兩塊，300 條以下當天晚上就好，也可以付錢趕工。完工會發 10% 紅包。';
  }
  // a district of the other player's in the panel: what stands there, nothing to pay for
  function renderForeign() {
    const who = ownerName(district);
    row(`👥 ${DISTRICTS[district].full}是${who}的區`, `${who}蓋好的地方都可以去逛、去用；這一區只有${who}能蓋。${shared.online() ? `${who}現在在線上。` : `${who}不在線上時，工程會暫停（屋主休息中）。`}`, [backBtn()]);
    for (const lot of LOTS.filter((l) => l.district === district)) {
      if (personal(lot.id)) continue;
      const v = V(lot.id);
      const s = stateOf(lot.id);
      const desc = s === 'busy' ? `🚧 ${who}正在蓋：${optName(lot.id, v.opt)}${shared.online() ? '' : '（屋主休息中，暫停施工）'}` : s === 'built' ? `✅ ${optName(lot.id, v.built)}${lot.levels ? `・Lv${levelOf(lot.id)}` : ''}・捐贈：${who}・${lot.effect}` : '還是空地';
      row(lot.name, desc, goBtn(lot.id), v?.built ? optPic(lot.id, v.built) : v?.opt ? optPic(lot.id, v.opt) : optPic(lot.id, Object.keys(lot.opts)[0]));
    }
    if (foot) foot.textContent = `共享世界：每一區只屬於一個人，誰先在那一區捐款就是誰的。`;
  }
  // (opened from the menu it starts on the 城市 overview; opened for a lot, on that lot's page)
  function open(id = null) { endTry(); notice = ''; openKey = null; panel.classList.add('show'); if (id && LOT[id]) { openLot(id); return; } tab = 'city'; district = null; cityD = null; view = null; render(); list.scrollTop = 0; }
  function close() { panel.classList.remove('show'); }

  // ---- every second: finish work, start the next, lamps at night ----
  let tick = 0;
  let t = 0;
  const opened = Object.fromEntries(Object.keys(DISTRICTS).map((k) => [k, districtOpen(k)]));
  const litNight = {};
  const openerOn = {};
  function update(dt, { indoors = false } = {}) {
    t += dt;
    root.visible = !indoors;
    tick -= dt;
    if (tick > 0) return;
    tick = 1;
    const now = clock.total;
    for (const id of Object.keys(sites)) {
      const r = R(id);
      if (r?.due != null && now >= r.due) finish(id);
    }
    invite();
    showTasks();
    payShops();
    backpay();
    for (const lot of LOTS) {
      if (!lot.opener) continue;
      const on = lotOpen(lot);
      if (openerOn[lot.id] === on) continue;
      if (openerOn[lot.id] === false) say(`「${lot.name}」可以開始捐了，蓋好${DISTRICTS[lot.district].name}就開放。`);
      openerOn[lot.id] = on;
      show(lot.id);
    }
    for (const district of Object.keys(DISTRICTS)) {
      const isOpen = districtOpen(district);
      if (isOpen !== opened[district]) {
        if (opened[district] === false && !foreignD(district)) { say(DISTRICTS[district].opened || `「${DISTRICTS[district].name}」的建設預定地開放了！選單「城市建設」看看。`); }
        opened[district] = isOpen;
        for (const l of LOTS) if (l.district === district || (isM(l) && areasOf(l).includes(district))) show(l.id);
        for (const f of fixtures) showFixture(f);
        realty?.redraw?.();
      }
      if (!busyIn(district)) {
        const q = LOTS.find((l) => l.district === district && R(l.id)?.queued);
        if (q) { start(q.id); persist(); show(q.id); render(); }
        // the other player's 動物之家 (共享世界) has a level but no record here: never theirs to start (James 2026-12-06: on
        // james8209044 this threw every frame once the partner's shelter was built, and every autopilot stopped at once)
        const u = !q && LOTS.find((l) => l.district === district && !foreignLot(l.id) && R(l.id) && nextLevel(l.id) && (R(l.id).upPaid || 0) >= nextLevel(l.id).fish && R(l.id).due == null);
        if (u) { const r = R(u.id); r.upgrading = true; r.due = buildDue(clock.total, nextLevel(u.id).fish, nextLevel(u.id).days); persist(); show(u.id); render(); }
      }
      const s = CV().style[district];
      if (s?.next && now >= s.next.due) {
        s.key = s.next.key;
        s.since = clock.day;
        delete s.next;
        persist();
        for (const l of LOTS) if (l.district === district) show(l.id);
        say(`整區換成「${STREET_STYLES[s.key].name}」了！`);
      }
    }
    // the lamps: on after dark; walking past them the first time each night cheers the cat up
    const night = clock.hour >= 18 || clock.hour < 6;
    for (const lot of LOTS) {
      if ((lot.kind || lot.id) !== 'lamp' || !sites[lot.id]) continue;
      const lamp = sites[lot.id].shown?.userData;
      if (!lamp?.light) continue;
      lamp.light.intensity = night ? 22 : 0;
      for (const m of lamp.glow || []) m.material.emissive.set(night ? '#b08a40' : '#000000');
      const nightId = clock.hour < 6 ? clock.day - 1 : clock.day;
      if (night && litNight[lot.id] !== nightId && V(lot.id)?.built && stateOf(lot.id) !== 'busy' && Math.hypot(player.pos.x - sites[lot.id].x, player.pos.z - sites[lot.id].z) < 14) {
        litNight[lot.id] = nightId;
        needs?.bump('fun', 5);
        say('巷口的燈好亮，晚上走回家也不怕。');
      }
    }
    // the street cats on their lot: a little wiggle of the tail
    for (const m of [...(sites.cats?.shown?.userData?.cats || []), ...(sites.yhCats?.shown?.userData?.cats || [])]) if (m.tail) m.tail.rotation.z = Math.sin(t * 2 + m.group.position.x) * 0.4;
    if (trial?.kind === 'opt' && !nearSite(trial.id, 140)) { endTry(); say('試看的東西收起來了。'); }
  }

  return {
    update, open, close, render, endTry, busStopNear, sites, lots: LOTS,
    get trial() { return trial; },
    built: (id) => V(id)?.built || null,
    builtCount: (district = null) => LOTS.filter((l) => (!district || l.district === district) && V(l.id)?.built).length,
    // 共享世界
    foreign: foreignD, ownerName, mine: mineFor, refreshShared, canJoin, myDistricts,
    // 縫合計畫 (James 2026-12-05「縫合計畫應該是做完前置的人才能接取」): a mission's prerequisites are
    // this player's own: their own built lot, a district open and theirs (not the other player's)
    ownBuilt: (id) => !!R(id)?.built, ownCount: (d) => LOTS.filter((l) => l.district === d && !l.bonus && R(l.id)?.built).length, ownOpen: (d) => !foreignD(d) && districtOpen(d), starter: (d) => starterD(d),
    places: () => [
      ...Object.values(sites).map((s) => ({ name: V(s.lot.id)?.built ? optName(s.lot.id, V(s.lot.id).built) : `建設預定地：${s.lot.name}`, x: s.x, z: s.z, kind: V(s.lot.id)?.built ? 'park' : 'work', major: false })),
      ...Object.keys(CV().after).filter((id) => afterOf(id) && sites[id]).map((id) => ({ name: afterOf(id).kind === 'talk' ? '完工任務：聽大家怎麼說' : '完工任務：拍完工照', x: sites[id].x, z: sites[id].z, kind: 'work', major: true })),
      ...fixtures.filter((f) => districtOpen(f.fx.district)).map((f) => ({ name: f.fx.name, x: f.x, z: f.z, kind: 'food', major: false })),
      ...tasks.filter((t) => taskReady(t.district)).map((t) => { const p = new THREE.Vector3().setFromMatrixPosition(t.g.matrixWorld); return { name: TASKS[t.key].mark || TASKS[t.key].name, x: p.x, z: p.z, kind: 'work', major: true }; }),
    ],
    districtOpen, needParts, stateOf, optName,
    // built fishing decks for the big map: [{ id, place, x, z }]
    fishSpots: () => Object.entries(FISH_DECK).filter(([id, d]) => sites[id] && V(id)?.built === d.built).map(([id, d]) => { const p = sites[id].W(...d.seat); return { id, place: d.place, x: p.x, z: p.z }; }),
    level: levelOf,
    setOnLevel: (f) => { onLevel = f; },
    addTab: (t) => extTabs.push(t), setRateBonus: (f) => { rateBonus = f; }, setRateBonus2: (f) => { rateBonus2 = f; }, setMrtView: (f) => { mrtView = f; }, mrtSplit: () => ({ side: mrtSide(), mine: mrtLinesOf(true), other: mrtLinesOf(false), full: mrtOwnFull(), otherOpen: mrtOtherOpen(), partner: withPartner() ? shared.partner.name || '朋友' : null }), setOnTheme: (f) => { onTheme = f; }, mrtTheme, themeOf, setMrtTheme, areasOf: (id) => areasOf(LOT[id]), foreignLot, lotOpen: (id) => lotOpen(LOT[id]), fishOf, lotOwner: (id) => lotOwner(LOT[id]), phaseOf, setExtraPay: (f) => { extraPay = f; },
    debug: {
      tp: (id) => { const s = sites[id]; const p = s.W(s.lot.w / 2 - 1.2, s.lot.d / 2 + 2.5); return { x: p.x, z: p.z }; },
      finishAll: () => { for (const id of Object.keys(sites)) { const r = R(id); if (r?.due != null) { r.due = clock.total; } } tick = 0; update(0); },
      tryOpt, tryStyle, choose, donate, setStyle, show,
      reset: () => { save.data.civic = {}; persist(); for (const id of Object.keys(sites)) show(id); },
      fixtures: () => fixtures, useLabel, use,
      tasks: () => tasks,
    },
  };
}
