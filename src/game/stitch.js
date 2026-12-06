import * as THREE from 'three';
import { makePerson } from './npc.js';
import { mulberry } from './city.js';
import { toon } from '../parts.js';
import { play } from './sfx.js';
import { LOTS, DISTRICTS } from './civic.js';
import { MRT_THEMES, MRT_STATIONS } from './mrt.js';

// 縫合計畫・市長幕僚 (James 2026-12-05: "我想融入各區的縫合計畫，公車就是一個不錯的例子" and "可以做成高市長
// 任命小咪當幕僚的一種任務，然後酬勞豐厚"; he chose the appointment plus the first three lines).
//
// Once 三重 is open and 高市長 is at ♥5, one evening he asks 小咪 to be his 市長幕僚. That's work, not
// donations: the city pays for the building and 小咪 is paid for the job. A 縫合 mission goes
//   1 調查: photograph 9 things at 3 places (yellow flags with a camera), about 5 minutes,
//   2 聽居民: 6 residents with a「!」; pick the right question (the other two get nowhere),
//   3 座談會: the residents gather and ask 3 things back; what they said is the answer → 民意 1–3★,
//     (2 + 3 take about 15 minutes, James 2026-12-05: 「大約需要花費5分鐘以及15分鐘左右去完成」)
//   4 提案: pick one of three plans (in the 「📋 縫合計畫」 tab of the 城市建設 panel),
//   5 施工: a few days, with 1–2 突發狀況 sent to the phone by 高市長 (answered with a tap; a day
//     unanswered takes the careful option), moving 工期 / 預算 / 民意. Then that piece of the city
//     really changes and 高市長 writes with the pay: reward + up to 30% of it for budget left,
//     and 3★ 民意 counts one extra step towards the next rank.
// Pay 600–1200 條 a mission (×1.5, James 2026-12-05); each mission done can move 小咪 up a rank
// (幕僚 → 資深幕僚 → 首席幕僚 → 副市長), and the rank brings a daily 津貼 in the 回饋金 letter.
//
// The first lines:
//   公車路網: the one bus line becomes three that meet (本里環線, 板橋三重線, 河岸線); 小咪 can change
//     lines, and places at a stop give back 0.5% more each day.
//   河濱自行車道 (three pieces: 板橋→三重, 三重→蘆洲, 蘆洲→淡水): a coloured bike lane, cyclists on it,
//     a YouBike station at each end; 小咪 can ride one between stations.
//   三重拆圍牆綠廊: a walled-off old factory between two streets in 三重 becomes a way through — a
//     green path, a pocket park or a painted lane — that can be walked, and people do.
//
// save.data.stitch = { since, done: [ids], picked: { id: opt }, extra, grade: { id: { mood, budget, late, paid } },
//   active: { id, step, seen: [shot], talked: [person], mood, due, budget, late, inc: [{ k, at, sent, pick, auto }] } }

// James 2026-12-05 「酬勞增加50% 津貼增加一倍」: rewards ×1.5 (in MISSIONS), 津貼 ×2 here
export const RANKS = [
  { name: '市長幕僚', pay: 20, at: 0 },
  { name: '資深幕僚', pay: 40, at: 1 },
  { name: '首席幕僚', pay: 70, at: 3 },
  { name: '副市長', pay: 100, at: 5 },
];
const BIKE_ENDS = { banxin: 'river', sanchong: 'sanPark', luzhou: 'ferry', tamsui: 'wharf', datong: 'tpBridge', yonghe: 'fuhe', xindian: 'bitan', zhongzheng: 'gongguan', wanhua: 'longshan', jingmei: 'jmRiver' };
const LANE_OPTS = {
  red: { name: '紅色彩色瀝青', desc: '像河濱常見的紅色自行車道，遠遠就看得到。', color: '#c0584a' },
  green: { name: '綠色自行車道', desc: '綠色鋪面，旁邊畫白線，清清爽爽。', color: '#5a9a5a' },
  wood: { name: '木紋鋪面', desc: '仿木紋的鋪面，騎起來像在河邊散步。', color: '#a8865a' },
};
// Each mission: `look` = what 小咪 photographs at each of the 3 survey points (3 shots each, about
// 5 minutes of play, James 2026-12-05), `people` = 6 residents to hear (about 15 minutes with the
// 座談會); each has something to say, the right question to ask (`ask`) and what they then tell
// (`ans`). Three carry a `quiz` [question, answer, wrong, wrong] asked back at the 居民座談會.
export const MISSIONS = [
  {
    id: 'bus', name: '公車路網縫合', reward: 600, days: 2,
    brief: '各區的公車只有一條線繞一大圈，從本里去三重要坐好久。去看看幾個站，聽聽大家怎麼說，提一個新的路網。',
    need: (x) => (x.civic.ownBuilt('bus') ? null : '本里要先蓋好自己的公車亭'),
    points: (x) => ['bus', x.pickIn('banxin'), x.pickIn('sanchong')],
    look: [
      ['站牌上只有一條路線', '候車亭的椅子坐滿了人', '時刻表寫著「約 30 分鐘一班」'],
      ['這裡沒有直達三重的車', '路口很寬，公車要繞一大圈才轉得過來', '很多人在路邊招計程車'],
      ['這一站離捷運站很遠', '站牌被機車擋住了', '等車的人都在看手錶'],
    ],
    people: [
      { who: '提菜籃的阿姨', say: '從本里到三重要坐快一個小時，繞好大一圈。', ask: '你通常幾點去三重？', ans: '早上七點多啊，去三重的菜市場買菜，那時候車最擠。', quiz: ['阿姨通常幾點坐車去三重買菜？', '早上七點多', '中午十二點', '晚上八點'] },
      { who: '穿西裝的上班族', say: '我每天去板橋上班，要是有直達車就好了。', ask: '你都在哪裡換車？', ans: '在板橋車站換，常常一下車就看到要換的車開走了。', quiz: ['上班族說在哪裡換車最麻煩？', '板橋車站', '本里公車亭', '淡水碼頭'] },
      { who: '背書包的國中生', say: '在這裡等車，常常一等就是半天。', ask: '你覺得多久一班才夠？', ans: '十分鐘一班就好了啦，現在要等三十分鐘。', quiz: ['國中生覺得公車多久一班才夠？', '十分鐘一班', '一小時一班', '兩分鐘一班'] },
      { who: '拄拐杖的阿公', say: '公車的階梯好高，我每次上車都要人扶。', ask: '低底盤的公車會比較好嗎？', ans: '當然啊，低底盤的我自己就上得去。' },
      { who: '推嬰兒車的媽媽', say: '娃娃車推不上公車，只好叫計程車。', ask: '哪一站最需要無障礙？', ans: '三重那站，附近有診所，很多推車的人。' },
      { who: '公車司機', say: '這條線太長了，開一圈下來屁股都麻了。', ask: '拆成幾條線比較好？', ans: '我看拆成三條，在大站讓大家轉乘，就不用一直繞了。' },
    ],
    opts: {
      blue: { name: '藍色幹線', desc: '班次最密，每 10 分鐘一班。', color: '#3f7fc0', every: 10 },
      green: { name: '綠色電動公車', desc: '安靜不吵，每 15 分鐘一班。', color: '#5aa86a', every: 15 },
      cat: { name: '彩繪貓咪公車', desc: '車身畫滿貓咪，每 15 分鐘一班。', color: '#f0b040', every: 15 },
    },
    done: '三條公車線開通了：本里環線、板橋三重線、河岸線，在交會的站可以轉乘。公車經過的建設，回饋金每天多 0.5%。',
  },
  {
    id: 'bike1', name: '河濱自行車道（板橋→三重）', reward: 750, days: 3,
    brief: '板橋到三重的河濱，路斷斷續續的，騎到一半就得牽車。把這一段接起來。',
    need: (x) => (x.civic.ownOpen('sanchong') ? null : '三重要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('banxin', 'sanchong'),
    look: [
      ['河濱步道到這裡就斷了', '堤防的階梯沒有牽車的斜坡', '腳踏車都停在堤防邊'],
      ['這一段只有大馬路可以騎', '路口沒有給腳踏車的號誌', '有人在機車道上騎腳踏車'],
      ['公園裡有一條沒接起來的小路', '這裡風景很好，可惜沒有車道', '樹下有幾個空的車架'],
    ],
    people: [
      { who: '騎公路車的大哥', say: '河濱的路騎到一半就斷了，要扛車過去。', ask: '在哪裡斷掉？', ans: '就在堤防那個階梯，沒有斜坡，車子要用扛的。', quiz: ['大哥說自行車道在哪裡斷掉？', '堤防的階梯', '捷運站門口', '公園的廁所'] },
      { who: '買菜的阿嬤', say: '想騎腳踏車去三重，可是一路都是大馬路，好可怕。', ask: '你最怕哪個地方？', ans: '大路口啦，沒有腳踏車的燈，車子轉彎都不看。', quiz: ['阿嬤最怕騎過哪裡？', '沒有腳踏車號誌的大路口', '公園的草地', '河邊的涼亭'] },
      { who: '晨跑的叔叔', say: '早上跑步常被腳踏車嚇到。', ask: '要怎麼分才安全？', ans: '腳踏車道跟步道用顏色分開，大家就知道要走哪邊了。', quiz: ['晨跑的叔叔建議怎麼讓大家安全？', '用顏色把車道和步道分開', '全部禁止騎車', '晚上才可以騎'] },
      { who: '帶小孩的爸爸', say: '週末想帶小孩騎車，可是找不到地方借車。', ask: '借車站要設在哪？', ans: '起點和終點都要有，騎過去就能還車。' },
      { who: '河濱的清潔員', say: '這裡常有人亂丟東西。', ask: '車道蓋好會比較好嗎？', ans: '人多了反而大家會注意，路燈也亮，比較不會亂丟。' },
      { who: '大學生', say: '從板橋騎去三重的夜市，應該超讚。', ask: '晚上騎會不會太暗？', ans: '會耶，所以路燈很重要，最好每隔一段就有。' },
    ],
    opts: LANE_OPTS,
    done: '板橋到三重的自行車道接通了！兩端各有一個 YouBike 站，小咪可以騎車來回。',
  },
  {
    id: 'wall', name: '三重舊工廠圍牆→綠廊', reward: 1050, days: 3,
    brief: '三重有一座荒廢的舊工廠，圍牆把兩條街隔開，大家都要繞一大圈。跟附近的人聊聊，決定把它變成什麼。',
    need: (x) => (x.civic.ownOpen('sanchong') ? (x.getCorridor() ? null : '（找不到合適的地方）') : '三重要先開放（而且是你的區）'),
    points: (x) => x.corridorPoints(),
    look: [
      ['圍牆上貼滿了舊廣告', '鐵門用鍊子鎖住，鎖都生鏽了', '牆邊堆著沒人收的垃圾'],
      ['從縫隙看進去，工廠的屋頂破了一個洞', '裡面長滿了雜草', '有一棵大樹從牆裡長出來'],
      ['另一頭就是菜市場', '很多人在這裡繞路', '一位阿伯在牆邊下棋'],
    ],
    people: [
      { who: '接小孩的媽媽', say: '這面圍牆圍了二十年，小孩上學要繞一大圈。', ask: '繞一圈要走多久？', ans: '走路要十五分鐘，穿過去的話三分鐘就到了。', quiz: ['繞過舊工廠圍牆要走多久？', '十五分鐘', '一個小時', '一分鐘'] },
      { who: '夜班的保全', say: '裡面的工廠早就沒人了，晚上暗暗的有點可怕。', ask: '晚上最需要什麼？', ans: '路燈啦，亮一點大家就敢走了。', quiz: ['保全說晚上最需要什麼？', '路燈', '把圍牆加高', '養一隻大狗'] },
      { who: '菜市場的老闆', say: '要是能直接穿過去就好了，菜市場就在對面。', ask: '客人都從哪邊來？', ans: '大多是圍牆另一頭的社區來的，現在都懶得繞過來。', quiz: ['菜市場的客人大多從哪裡來？', '圍牆另一頭的社區', '淡水', '板橋車站'] },
      { who: '下棋的阿伯', say: '這棵大樹是我小時候就有的。', ask: '拆圍牆的時候樹要怎麼辦？', ans: '留下來啦，夏天大家可以在樹下乘涼。' },
      { who: '美術班的高中生', say: '這面牆好醜，好想把它畫成很漂亮的畫。', ask: '你想畫什麼？', ans: '畫三重以前的樣子，工廠、河、還有廟口。' },
      { who: '工廠的老員工', say: '我年輕的時候在這裡做了三十年。', ask: '你希望這裡變成什麼？', ans: '變成大家走得到的地方就好，不要再荒廢了。' },
    ],
    opts: {
      green: { name: '綠廊步道', desc: '拆掉圍牆，種一排樹，中間一條步道，晚上有路燈。' },
      park: { name: '口袋公園', desc: '步道旁邊加一小塊草地和溜滑梯，小朋友放學可以玩。' },
      art: { name: '彩繪走廊', desc: '兩邊的牆留一段，請附近學校的學生畫上壁畫。' },
    },
    done: '圍牆拆掉了！兩條街之間多了一條可以穿過去的路，附近的人都改走這裡。',
  },
  {
    id: 'bike2', name: '河濱自行車道（三重→蘆洲）', reward: 900, days: 3,
    brief: '三重到蘆洲的河濱還沒有車道。接上它，從板橋就能一路騎到蘆洲。',
    need: (x) => (!x.S().done.includes('bike1') ? '先完成板橋→三重那一段' : x.civic.ownOpen('luzhou') ? null : '蘆洲要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('sanchong', 'luzhou'),
    look: [
      ['車道在公園這裡就停了', '堤外的路被砂石車壓得坑坑洞洞', '這裡連一個指標都沒有'],
      ['大卡車一直從旁邊開過去', '路肩很窄，只夠一台腳踏車', '有人牽著腳踏車走在路邊'],
      ['渡口旁邊有一大片空地', '很多人在這裡看河', '有一台被丟掉的舊腳踏車'],
    ],
    people: [
      { who: '騎車通勤的叔叔', say: '從三重去蘆洲，騎車要跟砂石車搶道。', ask: '砂石車什麼時候最多？', ans: '早上六點到九點，那時候我都嚇得要死。', quiz: ['砂石車什麼時候最多？', '早上六點到九點', '半夜', '中午吃飯時間'] },
      { who: '帶孫子的阿公', say: '週末想帶孫子騎車，可是路太危險了。', ask: '孫子幾歲了？', ans: '七歲，剛學會騎，所以車道一定要跟汽車分開。', quiz: ['阿公說車道一定要怎樣？', '跟汽車分開', '越窄越好', '只在晚上開放'] },
      { who: '渡口的船夫', say: '以前大家都坐船過河，現在都騎車了。', ask: '渡口這邊適合放什麼？', ans: '放一個借車站最好，下船就能騎。', quiz: ['船夫說渡口適合放什麼？', '借車站', '停車場', '加油站'] },
      { who: '釣魚的大叔', say: '我每天都騎車來釣魚。', ask: '路上哪裡最難騎？', ans: '中間那段路肩最窄的地方，常常要下來牽車。' },
      { who: '送貨的小哥', say: '車道蓋好了，我騎電動腳踏車送貨也方便。', ask: '會不會跟一般人搶道？', ans: '不會啦，我騎慢一點，大家互相讓。' },
      { who: '住堤防邊的阿姨', say: '晚上常有人在堤防邊飆車，好吵。', ask: '車道會讓這裡變好嗎？', ans: '有車道、有人在騎，飆車的就比較少來了。' },
    ],
    opts: LANE_OPTS,
    done: '三重到蘆洲的自行車道接通了！',
  },
  {
    id: 'bike3', name: '河濱自行車道（蘆洲→淡水）', reward: 1200, days: 4,
    brief: '最後一段：沿著淡水河騎到淡水看夕陽。這是整條河濱自行車道最長的一段。',
    need: (x) => (!x.S().done.includes('bike2') ? '先完成三重→蘆洲那一段' : x.civic.ownOpen('tamsui') ? null : '淡水要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('luzhou', 'tamsui'),
    look: [
      ['往北的路只到一半', '河邊的步道長滿了草', '有人在問路要怎麼騎到淡水'],
      ['這段沿著河，看得到觀音山', '路很窄，兩台車會不了車', '路邊有一個沒人管的舊涼亭'],
      ['淡水的碼頭人好多', '很多觀光客牽著租來的腳踏車', '夕陽把河面照成金色的'],
    ],
    people: [
      { who: '看夕陽的情侶', say: '要是能從蘆洲一路騎到淡水，我們天天去看夕陽。', ask: '夕陽幾點最漂亮？', ans: '差不多五點半，河面整片都是金色的。', quiz: ['情侶說夕陽幾點最漂亮？', '五點半左右', '早上八點', '中午十二點'] },
      { who: '租車店老闆', say: '淡水那邊的觀光客很多都想租車騎回台北。', ask: '他們最常抱怨什麼？', ans: '騎到一半路就沒了，只好牽車走回來。', quiz: ['租車店老闆說觀光客最常抱怨什麼？', '騎到一半路就沒了', '車子太新', '風景太美'] },
      { who: '要去爬山的登山客', say: '我想騎車到淡水，再去爬觀音山。', ask: '中途需要休息的地方嗎？', ans: '中間那個舊涼亭整理一下，就是最好的休息站。', quiz: ['登山客說中途哪裡可以當休息站？', '整理好的舊涼亭', '加油站', '捷運站'] },
      { who: '賣阿給的阿姨', say: '騎車來的客人都會買阿給當點心。', ask: '車道會讓生意變好嗎？', ans: '一定會啊，騎累了就會想吃東西。' },
      { who: '淡水的國小老師', say: '想帶學生騎車做戶外教學。', ask: '需要什麼設施？', ans: '安全的車道和廁所，還有借車站。' },
      { who: '撿垃圾的志工', say: '河邊的垃圾好多，騎車的人可以幫忙看看。', ask: '有什麼好方法嗎？', ans: '在車道旁邊放垃圾桶，大家順手就會丟。' },
    ],
    opts: LANE_OPTS,
    done: '整條河濱自行車道接通了！從板橋一路騎到淡水。',
  },
  // 大同 (James 2026-12-05 大同中山規劃)
  {
    id: 'bike4', name: '台北橋自行車道（三重→大同）', reward: 1050, days: 3,
    brief: '每天早上，台北橋上的機車多到像瀑布。要是有一條自行車道從三重河濱騎過橋，到大稻埕，很多人就不用擠機車了。',
    need: (x) => (x.civic.ownOpen('datong') ? null : '大同要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('sanchong', 'datong'),
    look: [
      ['河濱的車道到這裡就斷了', '上橋的引道好陡', '有人扛著腳踏車走樓梯'],
      ['橋上的機車道擠滿了機車', '人行道窄到只能一個人走', '騎腳踏車的人只好下來牽'],
      ['下了橋就是大稻埕', '碼頭邊有一大片空地', '貨櫃市集的人在等客人'],
    ],
    people: [
      { who: '騎機車上班的姐姐', say: '每天早上過台北橋都像在打仗。', ask: '幾點最塞？', ans: '七點半到八點半，整座橋都是機車。', quiz: ['姐姐說台北橋幾點最塞？', '七點半到八點半', '下午兩點', '半夜十二點'] },
      { who: '扛腳踏車的大學生', say: '我想騎車上課，可是上橋要扛車走樓梯。', ask: '最需要什麼？', ans: '一條可以騎上橋的緩坡，不用扛車。', quiz: ['大學生說最需要什麼？', '可以騎上橋的緩坡', '更多樓梯', '機車停車格'] },
      { who: '碼頭邊的攤販', say: '假日很多人騎車來，可是沒地方停車。', ask: '車要停哪裡比較好？', ans: '碼頭邊的空地放一排借車站就好了。', quiz: ['攤販說借車站適合放哪裡？', '碼頭邊的空地', '橋的正中間', '廟裡面'] },
      { who: '橋下運動的阿伯', say: '我每天在橋下走路，腳踏車騎太快很危險。', ask: '怎麼樣比較安全？', ans: '人跟車分開走，中間畫一條線就好。' },
      { who: '迪化街的老闆', say: '騎車來的客人會不會變多啊？', ask: '你希望客人怎麼來？', ans: '慢慢騎、慢慢逛，迪化街就是要慢慢走。' },
      { who: '送貨的阿弟', say: '我騎電動三輪車送貨到迪化街。', ask: '車道對你有幫助嗎？', ans: '有啊，不用跟大卡車擠了。' },
    ],
    opts: LANE_OPTS,
    done: '台北橋自行車道通了！從三重河濱可以一路騎到大稻埕碼頭。',
  },
  {
    id: 'mural', name: '大稻埕堤防彩繪', reward: 900, days: 2,
    brief: '大稻埕的堤防灰灰的，把河和老街隔開。大家說可以畫上壁畫，讓走到河邊的路變得好看。去聽聽大家想畫什麼。',
    need: (x) => (x.civic.ownOpen('datong') ? null : '大同要先開放（而且是你的區）'),
    points: () => ['tpBridge', 'dock', 'dihua'],
    look: [
      ['堤防灰灰的，上面被亂噴漆', '水門的鐵門生鏽了', '從這裡看不到河'],
      ['碼頭邊的牆有一點剝落', '牆角長了青苔', '一位阿嬤坐在牆邊賣玉蘭花'],
      ['迪化街的老房子好漂亮', '騎樓下的磁磚都是老花磚', '很多人在這裡拍照'],
    ],
    people: [
      { who: '畫畫的國中生', say: '我們班想一起去畫堤防！', ask: '你們想畫什麼？', ans: '想畫大稻埕以前的樣子，有帆船和茶行。', quiz: ['國中生想畫大稻埕什麼時候的樣子？', '以前的樣子', '一百年後', '外太空'] },
      { who: '賣玉蘭花的阿嬤', say: '這面牆我看了五十年了，都灰灰的。', ask: '阿嬤喜歡什麼顏色？', ans: '要亮一點，像過年那樣紅紅的。', quiz: ['阿嬤喜歡什麼樣的顏色？', '紅紅亮亮的', '全部黑色', '透明的'] },
      { who: '拍婚紗的攝影師', say: '大稻埕好多人來拍照，可是堤防這段都不拍。', ask: '怎樣會讓大家來拍？', ans: '有一面大壁畫，傍晚夕陽照上去，一定很多人來。', quiz: ['攝影師說什麼時候拍壁畫最好看？', '傍晚夕陽的時候', '下大雨的時候', '半夜'] },
      { who: '水門的管理員', say: '畫可以畫，水門一定要留著能開。', ask: '還有要注意的嗎？', ans: '要用防水的漆，颱風天河水會淹上來。' },
      { who: '茶行的老闆', say: '以前茶葉都是從這個碼頭運出去的。', ask: '那時候碼頭長什麼樣？', ans: '滿滿的帆船，整條河都是茶香。' },
      { who: '布莊的阿姨', say: '我可以捐一些花布的圖案給你們參考。', ask: '花布上都畫什麼？', ans: '牡丹花最多，大紅大綠，客家花布最漂亮。' },
    ],
    opts: {
      sails: { name: '老帆船與茶香', desc: '畫滿以前大稻埕碼頭的帆船和茶箱，傍晚夕陽照上去像一幅老照片。', colors: ['#3f6a8a', '#e8d8b0', '#b8603f'] },
      peony: { name: '花布牡丹', desc: '大紅大綠的客家花布圖案，整面堤防像一塊花布。', colors: ['#d8302a', '#2f8a4a', '#f6cf2a'] },
      cats: { name: '大稻埕的貓', desc: '畫上住在大稻埕的街貓，每一隻都有名字。', colors: ['#e0a050', '#f4f2ec', '#4a4a50'] },
    },
    done: '堤防變成一面長長的壁畫了！走到河邊的路上，大家都停下來拍照。',
  },
  // ---- 永和起始線的縫合計畫 (James 2026-12-05「永和路線的人也要有自己的縫合計畫」) ----
  {
    id: 'zyBus', name: '中永和公車路網', reward: 600, days: 2, line: 'yonghe',
    brief: '永和的巷子像迷宮，公車只有一條線繞來繞去，要去中和得轉好幾次車。去看看幾個站，聽聽大家怎麼說，提一個中永和的新路網。',
    need: (x) => (x.civic.ownBuilt('yhBus') ? null : '永和要先蓋好自己的「永和公車亭」'),
    points: (x) => ['yhBus', x.pickIn('yonghe'), x.pickIn('zhonghe')],
    look: [
      ['站牌上的路線號碼被貼紙蓋住了', '候車亭旁邊停滿了機車', '時刻表寫著「約 25 分鐘一班」'],
      ['巷子太窄，公車要倒車才轉得過去', '路口的人都在看手機查路線', '沒有一班車直接去中和'],
      ['這一站離捷運站要走十分鐘', '下雨天大家擠在騎樓下等車', '有人在問路要怎麼去華新街'],
    ],
    people: [
      { who: '賣豆漿的老闆', say: '我每天凌晨三點就要開店，那時候根本沒有公車。', ask: '你最早要幾點的車？', ans: '四點半啦，最早一班要是四點半就好了。', quiz: ['豆漿店老闆希望最早一班車幾點？', '四點半', '早上九點', '中午十二點'] },
      { who: '去中和上班的姐姐', say: '從永和去中和明明很近，坐公車卻要轉兩次。', ask: '你都在哪裡轉車？', ans: '在頂溪站轉，常常一下車就看到要換的車開走了。', quiz: ['姐姐說在哪裡轉車最麻煩？', '頂溪站', '碧潭', '台北101'] },
      { who: '買菜的阿嬤', say: '巷子裡的公車站都被機車擋住了，我都看不到車來。', ask: '站牌要怎麼改比較好？', ans: '站牌旁邊畫紅線，不准停機車，車子來就看得到。', quiz: ['阿嬤說站牌旁邊要怎麼改？', '畫紅線不准停機車', '種一棵大樹', '放一台販賣機'] },
      { who: '國小的導護媽媽', say: '小朋友放學都在路邊等車，好危險。', ask: '學校旁邊需要什麼？', ans: '一個有屋頂的候車亭，離馬路遠一點。' },
      { who: '計程車司機', say: '永和的巷子我開了二十年還是會迷路。', ask: '公車該怎麼走？', ans: '走大路就好，永和路、中正路、中山路，巷子讓小巴去。' },
      { who: '公車司機', say: '這條線又長又彎，開一圈下來腰都痠了。', ask: '拆成幾條線比較好？', ans: '拆成兩條，一條繞永和，一條直通中和，在頂溪轉乘。' },
    ],
    opts: {
      blue: { name: '藍色幹線', desc: '班次最密，每 10 分鐘一班。', color: '#3f7fc0', every: 10 },
      green: { name: '綠色電動公車', desc: '安靜不吵，每 15 分鐘一班。', color: '#5aa86a', every: 15 },
      soy: { name: '豆漿色小巴', desc: '奶白色的小巴，鑽得進永和的巷子，每 15 分鐘一班。', color: '#e8d8b0', every: 15 },
    },
    done: '中永和的公車開通了：永和環線、中永和線，在交會的站可以轉乘。公車經過的建設，回饋金每天多 0.5%。',
  },
  {
    id: 'xdBike', name: '新店溪自行車道（永和→新店）', reward: 750, days: 3, line: 'yonghe',
    brief: '從永和沿著新店溪往上游騎，騎到一半就沒路了。把這一段接起來，一路騎到碧潭。',
    need: (x) => (!x.S().done.includes('zyBus') ? '先完成「中永和公車路網」' : x.civic.ownOpen('xindian') ? null : '新店要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('yonghe', 'xindian'),
    look: [
      ['福和橋下的車道到這裡就停了', '堤防的樓梯沒有牽車的斜坡', '週末的跳蚤市場擋住了路'],
      ['秀朗橋下只有一條窄窄的小路', '路邊的草長得比我還高', '有人牽著腳踏車慢慢走'],
      ['碧潭邊的人好多', '租天鵝船的人在排隊', '吊橋上有人在拍照'],
    ],
    people: [
      { who: '騎車上班的叔叔', say: '從永和騎到新店，有一段一定要騎上大馬路。', ask: '哪一段最危險？', ans: '秀朗橋那邊，汽車開好快，又沒有車道。', quiz: ['叔叔說哪一段最危險？', '秀朗橋那邊', '永和豆漿店門口', '碧潭吊橋上'] },
      { who: '跳蚤市場的阿伯', say: '週末我在福和橋下擺攤，騎車的人都要繞過去。', ask: '車道要怎麼走才不會擋到？', ans: '從攤子後面靠河那邊走，大家都方便。', quiz: ['阿伯說車道從哪邊走比較好？', '攤子後面靠河那邊', '穿過攤子中間', '走到橋上面'] },
      { who: '划天鵝船的情侶', say: '我們想從永和騎車來碧潭，再划一圈天鵝船。', ask: '你們幾點來最好？', ans: '傍晚，夕陽照在潭面上金金的。', quiz: ['情侶說幾點來碧潭最好？', '傍晚', '半夜三點', '早上六點'] },
      { who: '溪邊釣魚的阿公', say: '溪邊的路好久沒人整理了。', ask: '車道蓋好你會來嗎？', ans: '會啊，騎車來釣魚，回家順便買菜。' },
      { who: '帶狗散步的姐姐', say: '晚上溪邊太暗了，我都不敢走太遠。', ask: '最需要什麼？', ans: '路燈，每隔一段就要有一盞。' },
      { who: '新店的高中生', say: '我們想騎車去永和吃豆漿。', ask: '你們會騎多遠？', ans: '從碧潭騎到福和橋，大概四十分鐘吧。' },
    ],
    opts: LANE_OPTS,
    done: '永和到新店的自行車道接通了！兩端各有一個 YouBike 站，可以一路騎到碧潭。',
  },
  {
    id: 'bitanWalk', name: '碧潭水岸步道', reward: 900, days: 3, line: 'yonghe',
    brief: '碧潭、新店老街和和美山明明很近，中間卻被停車場和圍籬隔開。把它們用一條水岸步道串起來。',
    need: (x) => (x.civic.ownCount('xindian') >= 3 ? null : `新店要先自己蓋好 3 項（現在 ${x.civic.ownCount('xindian')} 項）`),
    points: () => ['bitan', 'xdOld', 'hemei'],
    look: [
      ['吊橋下的步道只有一半', '潭邊的欄杆生鏽了', '天鵝船碼頭旁邊堆著雜物'],
      ['老街的巷子走到底就是圍籬', '渡船頭的石階長滿了青苔', '老茶行的阿伯坐在門口喝茶'],
      ['和美山的登山口被停車場擋住了', '步道口的指標褪色了', '一群小學生在找路'],
    ],
    people: [
      { who: '老茶行的阿伯', say: '以前渡船頭到老街是一條路，後來被圍起來了。', ask: '以前的路是怎麼走的？', ans: '沿著潭邊走，經過渡船頭，一路走到老街口。', quiz: ['以前的路沿著哪裡走？', '沿著潭邊', '從山頂上', '從地下道'] },
      { who: '步道的志工', say: '和美山的登山口好難找，很多人走錯路。', ask: '怎麼樣比較好找？', ans: '從吊橋那頭一路畫指標，走到登山口就不會錯。', quiz: ['志工說指標要從哪裡畫起？', '從吊橋那頭', '從台北車站', '從老茶行屋頂'] },
      { who: '天鵝船的老闆', say: '客人划完船都不知道要去哪裡逛。', ask: '你希望他們去哪裡？', ans: '去老街吃東西，再走去看和美山的螢火蟲。', quiz: ['老闆希望客人划完船去哪裡？', '老街吃東西', '回家睡覺', '去機場'] },
      { who: '推輪椅的兒子', say: '我想推媽媽來看碧潭，可是到處都是階梯。', ask: '步道要注意什麼？', ans: '要有斜坡，輪椅才推得上去。' },
      { who: '畫畫的阿姨', say: '我每個禮拜都來畫吊橋。', ask: '你最喜歡哪個角度？', ans: '從渡船頭看過去，吊橋和山剛好在一起。' },
      { who: '昆蟲老師', say: '和美山晚上有螢火蟲，可是步道太亮會嚇跑牠們。', ask: '路燈要怎麼裝？', ans: '低低的、暖暖的燈，照地上就好，不要照天上。' },
    ],
    opts: {
      wood: { name: '木棧水岸步道', desc: '貼著潭邊的木頭步道，走起來咚咚響。', color: '#a8865a' },
      stone: { name: '洗石子步道', desc: '老街風格的洗石子路面，和渡船頭的石階連在一起。', color: '#b8b2a6' },
      green: { name: '綠蔭步道', desc: '兩邊種滿樹，夏天走起來好涼。', color: '#7aa860' },
    },
    done: '碧潭、新店老街和和美山連起來了！沿著水岸步道就能一路逛過去。',
  },
  {
    id: 'ggLink', name: '公館水岸連通（新店溪→公館）', reward: 1050, days: 3, line: 'yonghe',
    brief: '從新店溪的河濱到公館，中間隔著高高的堤防和大馬路，騎車的人要扛車爬樓梯。把河濱和公館接起來。',
    need: (x) => (!x.S().done.includes('xdBike') ? '先完成「新店溪自行車道（永和→新店）」' : x.civic.ownOpen('zhongzheng') ? null : '中正要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('xindian', 'zhongzheng'),
    look: [
      ['河濱車道到堤防就停了', '水門的鐵門好窄', '騎車的人在水門前排隊'],
      ['堤防外面就是大馬路', '人行道上擠滿了學生', '有人扛著腳踏車走天橋'],
      ['公館的河邊有一大片空地', '自來水園區的老房子好漂亮', '晚上這裡有人在練團'],
    ],
    people: [
      { who: '扛車的大學生', say: '從河濱去學校，每天都要扛車走天橋。', ask: '最需要什麼？', ans: '一個可以直接騎出去的水門，不用扛車。', quiz: ['大學生最需要什麼？', '可以直接騎出去的水門', '更高的天橋', '更多樓梯'] },
      { who: '水門管理員', say: '水門可以開大一點，可是颱風天一定要關得起來。', ask: '要注意什麼？', ans: '颱風來之前一個小時要能關好，所以門要好推。', quiz: ['管理員說颱風來之前多久要能關好水門？', '一個小時', '一個月', '一分鐘都不用'] },
      { who: '河邊練團的樂手', say: '晚上我們在河邊練團，大家都會停下來聽。', ask: '你們希望有什麼？', ans: '一個小小的舞台和幾盞燈，就可以辦河岸音樂會。', quiz: ['樂手希望河邊有什麼？', '小舞台和幾盞燈', '停車場', '加油站'] },
      { who: '寶藏巖的藝術家', say: '從河邊走上來就是我們的村子。', ask: '你希望路怎麼走？', ans: '經過村子的小路，大家可以順便進來看展。' },
      { who: '賣烤玉米的阿姨', say: '騎車的人多了，我的生意就好了。', ask: '你攤子擺哪裡？', ans: '水門出口旁邊，大家騎出來就看得到。' },
      { who: '晨跑的教授', say: '我每天沿著河跑，跑到公館就沒路了。', ask: '要怎麼分才安全？', ans: '跑步和騎車分兩邊，中間畫一條線。' },
    ],
    opts: LANE_OPTS,
    done: '新店溪河濱一路接到公館了！水門變寬，騎車的人不用再扛車。',
  },
  {
    id: 'forestGreen', name: '大安森林公園綠廊（中正→大安）', reward: 1050, days: 3, line: 'yonghe',
    brief: '從自由廣場走到大安森林公園，要穿過好幾個大路口，夏天曬得頭昏。種一條綠廊，把兩塊綠地接起來。',
    need: (x) => (x.civic.ownOpen('daan') ? null : '大安要先開放（而且是你的區）'),
    points: () => ['memorial', 'yongkang', 'forest'],
    look: [
      ['自由廣場出來就是大馬路', '人行道上沒有一棵樹', '等紅燈的人都躲在電線桿的影子裡'],
      ['永康街口的人好多', '騎樓被機車停滿了', '有一棵老榕樹被圍在水泥裡'],
      ['森林公園的入口好遠', '公園旁邊的人行道很窄', '鷺鷥從公園飛出來停在路燈上'],
    ],
    people: [
      { who: '推娃娃車的爸爸', say: '從廣場推到森林公園，太陽好大，寶寶都哭了。', ask: '最需要什麼？', ans: '一整排大樹，走在樹蔭下就不熱了。', quiz: ['爸爸說最需要什麼？', '一整排大樹', '更多冷氣', '一座天橋'] },
      { who: '永康街的店長', say: '客人都從捷運站直接走掉，不會走過來。', ask: '要怎麼讓大家走過來？', ans: '路上有樹、有椅子，大家就會慢慢逛過來。', quiz: ['店長說怎樣大家會逛過來？', '路上有樹有椅子', '把路封起來', '只能開車來'] },
      { who: '賞鳥的老師', say: '鷺鷥會在兩個公園之間飛來飛去。', ask: '綠廊對鳥有幫助嗎？', ans: '有啊，樹連起來，鳥就有地方停，不會撞到玻璃。', quiz: ['老師說綠廊怎麼幫鳥？', '鳥有地方停', '鳥會變大', '鳥會學說話'] },
      { who: '騎 YouBike 的學生', say: '大路口好難過，紅燈好長。', ask: '路口要怎麼改？', ans: '行人和腳踏車先走幾秒，車子再走。' },
      { who: '老榕樹旁的阿嬤', say: '這棵榕樹比我還老，根都被水泥壓住了。', ask: '要怎麼救它？', ans: '把旁邊的水泥敲掉，讓根可以喘氣。' },
      { who: '公園的園丁', say: '種樹不難，難的是每天澆水。', ask: '要種什麼樹？', ans: '種本土的樹，像樟樹和光蠟樹，好照顧又會長很大。' },
    ],
    opts: {
      camphor: { name: '樟樹綠廊', desc: '兩排樟樹，樹蔭連成一條綠色的隧道。', color: '#6a9a50' },
      flower: { name: '花草步道', desc: '矮矮的花草和木椅，一路開著季節的花。', color: '#c8a0b8' },
      rain: { name: '雨水花園', desc: '下雨的時候水會流進小花園，晴天是一條小溪。', color: '#7aa8b8' },
    },
    done: '自由廣場到大安森林公園的綠廊完成了！一路都是樹蔭，鷺鷥也跟著飛過來了。',
  },
  {
    id: 'hzBike', name: '華中橋自行車道（永和→萬華）', reward: 1200, days: 4, line: 'yonghe',
    brief: '從永和過華中橋到萬華，橋上的機車道擠得水洩不通。在橋邊加一條自行車道，從永和河濱直接騎到艋舺。',
    need: (x) => (x.civic.ownOpen('wanhua') ? null : '萬華要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('yonghe', 'wanhua'),
    look: [
      ['永和這頭的引道好陡', '機車道一路排到橋下', '腳踏車只能跟機車擠'],
      ['橋中間看得到兩邊的河濱', '風好大，帽子差點飛走', '人行道上有人在牽車'],
      ['萬華這頭的河濱好安靜', '老堤防上畫著艋舺的船', '一群阿公在河邊下棋'],
    ],
    people: [
      { who: '騎機車通勤的阿姨', say: '每天早上華中橋都塞爆，騎車也走不動。', ask: '幾點最塞？', ans: '七點到八點半，整座橋都是機車。', quiz: ['阿姨說華中橋幾點最塞？', '七點到八點半', '下午三點', '半夜'] },
      { who: '萬華的老師傅', say: '以前艋舺的船就停在這條河邊。', ask: '你希望河邊變成什麼樣？', ans: '大家騎車、散步，又熱鬧起來，像以前一樣。', quiz: ['老師傅希望河邊怎麼樣？', '又熱鬧起來', '變成停車場', '圍起來不准進'] },
      { who: '騎車的大學生', say: '從永和去西門町，騎車其實很快，可是橋好可怕。', ask: '怎樣比較安全？', ans: '自行車道要用欄杆和機車道隔開。', quiz: ['大學生說自行車道要怎樣才安全？', '用欄杆和機車道隔開', '跟機車一起騎', '只在晚上開'] },
      { who: '下棋的阿公', say: '車道蓋好，我孫子就可以騎車來看我。', ask: '他住哪裡？', ans: '住永和，騎車過橋十分鐘就到了。' },
      { who: '龍山寺的志工', say: '假日好多人騎車來拜拜。', ask: '車要停哪裡？', ans: '河濱出口放一排借車站，走過來就到龍山寺。' },
      { who: '橋下的清潔隊員', say: '橋下常常有人亂丟垃圾。', ask: '車道會讓這裡變好嗎？', ans: '人多了、燈亮了，亂丟的就少了。' },
    ],
    opts: LANE_OPTS,
    done: '華中橋自行車道通了！從永和河濱一路騎到萬華，再去龍山寺走走。',
  },
  // 永和線的支線 (James 2026-12-05「加永和線的新區」): like the others, only on this player's own record
  {
    id: 'jmBike', name: '景美溪自行車道（永和→景美）', reward: 750, days: 3, line: 'yonghe',
    brief: '新店溪的河濱騎到景美溪口就斷了，要騎上羅斯福路才進得了景美。把這一段接起來，一路騎到景美橋下。',
    need: (x) => (x.civic.ownOpen('jingmei') ? null : '景美要先開放（而且是你的區）'),
    points: (x) => x.bikePoints('yonghe', 'jingmei'),
    look: [
      ['福和橋下的車道往上游騎就分岔了', '指標寫著「景美溪」，箭頭卻指向堤防', '堤防的樓梯沒有斜坡'],
      ['兩條溪交會的地方好寬', '白鷺鷥站在沙洲上', '有人牽著腳踏車走過草地'],
      ['景美橋下有一大片空地', '河堤上有人在慢跑', '夜市的味道從堤防外面飄進來'],
    ],
    people: [
      { who: '騎車去景美夜市的姐姐', say: '從永和騎到景美夜市，一定要騎上羅斯福路。', ask: '哪一段最可怕？', ans: '景美橋那個路口，公車一直開過來。', quiz: ['姐姐說哪一段最可怕？', '景美橋那個路口', '永和豆漿店門口', '動物園門口'] },
      { who: '賞鳥的阿伯', say: '景美溪口的沙洲有好多鷺鷥。', ask: '車道經過要注意什麼？', ans: '離沙洲遠一點，不要嚇到鳥，晚上燈也不要太亮。', quiz: ['阿伯說車道經過沙洲要怎樣？', '離遠一點，燈不要太亮', '蓋一座停車場', '把沙洲填平'] },
      { who: '世新大學的學生', say: '我們想騎車去河濱拍片。', ask: '你們最需要什麼？', ans: '景美橋下放一個借車站，下課就可以騎。', quiz: ['學生希望景美橋下放什麼？', '一個借車站', '一間百貨公司', '一座游泳池'] },
      { who: '河堤的慢跑教練', say: '跑步的人和騎車的人常常撞在一起。', ask: '要怎麼分？', ans: '畫兩條線，跑步的走靠河那邊。' },
      { who: '夜市的攤販', say: '騎車的人多了，晚上就會來吃東西。', ask: '你攤子賣什麼？', ans: '臭豆腐啦，騎車騎累了吃一份剛好。' },
      { who: '帶孫子的阿嬤', say: '我想帶孫子沿著河邊騎小車。', ask: '要注意什麼？', ans: '路要平平的，旁邊要有欄杆。' },
    ],
    opts: LANE_OPTS,
    done: '新店溪接到景美溪的自行車道通了！兩端各有一個 YouBike 站，可以一路騎到景美橋下。',
  },
  // 支線的縫合計畫 (James 2026-12-06「然後這些保護區能否合理的建立自己的縫合計畫？」, approved「好 可以」)
  {
    id: 'xianjiWalk', name: '仙跡岩步道串聯', reward: 900, days: 3, line: 'yonghe',
    brief: '景美溪河濱、景美夜市和仙跡岩登山口走路不用十分鐘，中間卻是窄巷和停車場，很多人找不到上山的路。用一條步道把三個地方串起來。',
    need: (x) => (x.civic.ownCount('jingmei') >= 3 ? null : `景美要先自己蓋好 3 項（現在 ${x.civic.ownCount('jingmei')} 項）`),
    points: () => ['jmRiver', 'jmNight', 'xianji'],
    look: [
      ['河堤的出口只有一道窄窄的樓梯', '指標寫著「仙跡岩」，箭頭卻被樹擋住了', '白鷺鷥站在水門上'],
      ['夜市白天的攤子都收起來了', '巷口停滿了機車', '有人拿著手機在找路'],
      ['登山口藏在兩棟公寓中間', '石階旁邊的扶手斷了一截', '一隻黑狗坐在第一階等人'],
    ],
    people: [
      { who: '爬山的阿嬤', say: '我每天早上爬仙跡岩，可是從河堤走過來要繞好大一圈。', ask: '你都怎麼走？', ans: '穿過夜市的巷子，可是早上機車好多，很危險。', quiz: ['阿嬤說穿過哪裡最危險？', '夜市的巷子', '動物園', '碧潭吊橋'] },
      { who: '夜市的攤販', say: '爬完山的人都很餓，可是不知道夜市就在旁邊。', ask: '要怎麼讓他們知道？', ans: '在登山口放一塊地圖，畫出往夜市的路。', quiz: ['攤販希望登山口放什麼？', '一塊往夜市的地圖', '一台自動販賣機', '一座摩天輪'] },
      { who: '世新的學生', say: '我們晚上會去河堤散步，可是巷子好暗。', ask: '最需要什麼？', ans: '低低的步道燈，一路接到河堤。', quiz: ['學生說巷子最需要什麼？', '低低的步道燈', '更多停車格', '大型廣告看板'] },
      { who: '集應廟的廟公', say: '以前上山的路是從廟後面走的。', ask: '那條路還在嗎？', ans: '還在，只是長滿了草，整理一下就可以走。' },
      { who: '帶狗的叔叔', say: '我的狗每天都要去河堤跑一圈。', ask: '步道要注意什麼？', ans: '河堤的樓梯旁邊加一條斜坡，狗和推車都好走。' },
      { who: '仙跡岩的志工', say: '週末上山的人好多，都擠在同一個登山口。', ask: '要怎麼分散？', ans: '從夜市那頭再開一個入口，大家就不會擠在一起。' },
    ],
    opts: {
      stone: { name: '石板山徑', desc: '一路鋪著石板，從河堤接到登山口，像老山路一樣。', color: '#a8a296' },
      lamp: { name: '夜光步道', desc: '地上嵌著小小的燈，晚上從夜市走到河堤也不怕。', color: '#e8d27a' },
      green: { name: '綠蔭小徑', desc: '兩邊種滿樹，夏天爬山前先在樹下涼一下。', color: '#7aa860' },
    },
    done: '景美溪河濱、景美夜市和仙跡岩連起來了！逛完夜市沿著步道就能一路走上山。',
  },
  {
    id: 'mzBus', name: '貓纜接駁公車', reward: 1050, days: 3, line: 'yonghe',
    brief: '從木柵市場去動物園和貓纜，只有一班繞來繞去的公車，政大的學生都用走的。規劃一條接駁公車，把市場、政大和動物園串起來。',
    need: (x) => (x.civic.ownOpen('muzha') ? null : '木柵要先開放（而且是你的區）'),
    points: () => ['mzMarket', 'nccu', 'zoo'],
    look: [
      ['市場口的站牌上只有一條路線', '買菜的阿姨提著兩大袋在等車', '時刻表寫著「約 30 分鐘一班」'],
      ['政大門口的人行道擠滿學生', '有人一邊走一邊看手機地圖', '河堤上有學生在跑步'],
      ['動物園門口排了好長的隊', '貓纜站要再走一段上坡', '小朋友坐在地上哭說走不動'],
    ],
    people: [
      { who: '提菜的阿姨', say: '我住貓空山上，下來買菜要等好久的車。', ask: '你最想要什麼？', ans: '市場口一班車直接到貓纜站，坐纜車就能回家。', quiz: ['阿姨希望公車從市場口直接開到哪裡？', '貓纜站', '台北101', '淡水河口'] },
      { who: '政大的學生', say: '從宿舍走到動物園站要二十分鐘。', ask: '幾點最需要車？', ans: '早上八點和下午五點，上下課的時候。', quiz: ['學生說幾點最需要車？', '早上八點和下午五點', '半夜三點', '中午十二點整'] },
      { who: '動物園的保育員', say: '假日來的家庭都把車停在路邊，塞到不行。', ask: '公車可以怎麼幫忙？', ans: '假日加開班次，大家就不用開車來。', quiz: ['保育員說假日要怎麼做？', '加開班次', '把動物園關起來', '多蓋停車場'] },
      { who: '茶行的老闆', say: '遊客坐纜車上山喝茶，下山就不知道去哪裡。', ask: '你希望他們去哪？', ans: '來市場逛逛，買一包鐵觀音回家。' },
      { who: '推娃娃車的媽媽', say: '公車的階梯好高，娃娃車推不上去。', ask: '要什麼樣的車？', ans: '低底盤的公車，推車、輪椅都能上。' },
      { who: '公車司機', say: '這條路線彎來彎去，乘客都說暈車。', ask: '怎麼改比較好？', ans: '走大路，市場、政大、動物園三站就好，又快又直。' },
    ],
    opts: {
      panda: { name: '貓熊彩繪公車', desc: '黑白貓熊彩繪的接駁車，小朋友看到都會揮手，每 15 分鐘一班。', color: '#4a4a4a', every: 15 },
      tea: { name: '茶綠小巴', desc: '茶葉綠的小巴，鑽得進山腳的小路，每 15 分鐘一班。', color: '#5a8a3a', every: 15 },
      express: { name: '直達快線', desc: '只停三站，最快，每 10 分鐘一班。', color: '#d8602a', every: 10 },
    },
    done: '貓纜接駁公車開通了：木柵市場、政大、動物園一條線。公車經過的建設，回饋金每天多 0.5%。',
  },
  {
    id: 'skWalk', name: '深坑老街人行徒步區', reward: 1200, days: 4, line: 'yonghe',
    brief: '假日的深坑老街人擠人，汽車和機車還一直開進來。把老街改成假日徒步區，從牌樓一路走到永安居，再過一座步行橋到景美溪上游。',
    need: (x) => (x.civic.ownOpen('shenkeng') ? null : '深坑要先開放（而且是你的區）'),
    points: () => ['skOld', 'yonganju', 'skRiver'],
    look: [
      ['機車從人群中間鑽過去', '豆腐攤前面排了一長串', '有人端著豆腐站在路中間吃'],
      ['往古厝的小路只有一條', '路邊停滿了遊覽車', '古厝門口的石獅子被擋住了'],
      ['溪邊沒有橋，要繞到大馬路', '對岸的竹林看得到走不到', '溪水清到看得見小魚'],
    ],
    people: [
      { who: '豆腐攤的老闆', say: '假日人好多，機車還一直按喇叭。', ask: '要怎麼改？', ans: '假日封街，只讓人走，貨車早上十點前送完。', quiz: ['老闆說貨車要幾點前送完貨？', '早上十點前', '晚上十二點', '中午一點'] },
      { who: '古厝的管理員', say: '永安居好漂亮，可是遊客都不知道在這裡。', ask: '要怎麼讓大家走過來？', ans: '從老街口一路鋪紅磚，跟著紅磚走就到了。', quiz: ['管理員說要鋪什麼讓大家跟著走？', '紅磚', '鐵軌', '紅地毯'] },
      { who: '溪邊的釣客', say: '對岸的竹林好漂亮，可是要繞好遠才過得去。', ask: '你希望有什麼？', ans: '一座小小的步行橋，走過去就到竹林。', quiz: ['釣客希望溪上有什麼？', '一座步行橋', '一座高架道路', '一個大停車場'] },
      { who: '老街的阿嬤', say: '我在這裡住了七十年，以前這條街都是人走的。', ask: '以前長什麼樣？', ans: '兩邊都是紅磚屋，中間是石板路，小孩在街上跑。' },
      { who: '騎機車的送貨員', say: '封街的話，我們貨要怎麼送？', ask: '你覺得怎樣比較好？', ans: '早上留一段時間給貨車，大家都方便。' },
      { who: '觀光客', say: '吃完豆腐想找地方坐，到處都沒有椅子。', ask: '要放在哪裡？', ans: '老茄苳樹下放幾張長椅，坐著吃最舒服。' },
    ],
    opts: {
      brick: { name: '紅磚老街路', desc: '整條街鋪回紅磚，和兩邊的紅磚屋一個顏色。', color: '#b7735c' },
      stone: { name: '石板徒步街', desc: '灰色石板路，像阿嬤小時候的樣子。', color: '#a8a296' },
      bamboo: { name: '竹影步道', desc: '路邊種一排竹子，一路接到溪邊的竹林。', color: '#7aa850' },
    },
    done: '深坑老街變成假日徒步區了！從牌樓一路走到永安居，再過步行橋就是景美溪上游的竹林。',
  },
  // 捷運路網規劃 (James 2026-12-06「我接下來想做開通捷運的計畫」, 企劃書 3.1): the mission that opens the
  // 慢慢捷運. 高市長 phones one evening once 2 missions are done and 4 districts are this player's own
  // and open. The three plans are the stations' look (站內外觀主題, civic.js setMrtTheme); done, the
  // 🚇 捷運 tab of the 城市建設 opens and every open district's stations can be paid for.
  {
    id: 'mrt', name: '捷運路網規劃', reward: 900, days: 2,
    brief: '市府想蓋「慢慢捷運」，把各區用地下的捷運接起來。去三個預定的車站位置看看，聽聽大家怎麼說，再幫捷運局選一種車站的樣子。',
    need: (x) => { const n = x.S().done.length; const d = x.ownDistricts(); return n >= 2 && d >= 4 ? (x.mrtPoints().length >= 3 ? null : '（找不到三個車站預定地）') : `要先完成 2 項縫合計畫（現在 ${Math.min(n, 2)} 項）、自己開放 4 個區（現在 ${Math.min(d, 4)} 區）`; },
    points: (x) => x.mrtPoints(),
    look: [
      ['公車站牌前面排了好長的隊', '人行道很寬，放得下一個出入口', '路口的機車多到停到紅線上'],
      ['這裡離最近的公車站要走十分鐘', '騎樓下有人在躲雨等車', '地上畫著「捷運出入口預定地」的噴漆'],
      ['大馬路上的車塞成一排', '轉角有一塊空地，圍著施工圍籬', '附近的住戶把窗戶關得緊緊的'],
    ],
    people: [
      { who: '撐傘等公車的阿姨', say: '下雨天等公車好久，鞋子都濕了。', ask: '你最希望捷運有什麼？', ans: '出入口要有屋頂啦，下雨天一路走下去都淋不到。', quiz: ['阿姨最希望捷運出入口有什麼？', '有屋頂，淋不到雨', '有溜滑梯', '有游泳池'] },
      { who: '趕時間的上班族', say: '我去台北上班要轉兩次車，每天都在跑。', ask: '你最想要哪裡可以轉車？', ans: '在大站轉一次就到，不要出站再走一大段。', quiz: ['上班族希望怎麼轉車？', '在大站轉一次就到', '每一站都要下車走路', '最好不要有轉乘站'] },
      { who: '推娃娃車的爸爸', say: '樓梯那麼多，娃娃車要怎麼下去？', ask: '車站一定要有什麼？', ans: '電梯啊！每一站都要有，推車和輪椅才進得去。', quiz: ['爸爸說每一站一定要有什麼？', '電梯', '販賣機', '旋轉門'] },
      { who: '住在大馬路旁的奶奶', say: '聽說捷運要蓋在地下？', ask: '蓋在地下你覺得怎麼樣？', ans: '地下比較安靜，不會吵到我們睡覺，我贊成。' },
      { who: '轉角的早餐店老闆', say: '施工的時候圍籬會不會擋到我的店？', ask: '施工的時候最怕什麼？', ans: '怕客人走不進來。圍籬留一條路，我就沒意見。' },
      { who: '放學的小學生', say: '捷運站可以畫貓咪嗎？', ask: '你想要車站長什麼樣子？', ans: '要漂亮的！灰灰的我不喜歡，有顏色、有植物都可以。' },
    ],
    opts: Object.fromEntries(Object.entries(MRT_THEMES).map(([k, T]) => [k, { name: T.name, desc: `${T.desc}（之後在城市建設的捷運分頁花 300 條可以換）` }])),
    done: '捷運局照你的規劃定案了！城市建設多了「🚇 捷運」分頁，已經開放的區都可以捐建車站；同一條線上相鄰兩站都蓋好，那一段隔天早上就通車。',
  },
];
// questions that get nothing useful (小咪 has to pick the right one); each resident gets two
const SMALLTALK = [
  ['你喜歡貓嗎？', '喜歡啊，你好可愛。……所以你想問什麼？'],
  ['今天天氣怎麼樣？', '還不錯吧？……你是來問天氣的嗎？'],
  ['附近有什麼好吃的？', '巷口的滷肉飯不錯。好啦，說正經的。'],
  ['你吃飽了沒？', '吃飽了，謝謝關心。還有別的要問嗎？'],
  ['可以摸摸你的頭嗎？', '……不行。'],
  ['你家住哪裡？', '這個不能隨便告訴你啦。'],
  ['你有養貓嗎？', '沒有耶，不過我很想養。'],
];

// 施工突發狀況 (James 2026-12-05 chose this design): 高市長 messages the phone at 7 AM; 小咪 answers
// with a tap, no walking. Each choice moves 工期 / 預算 / 民意. Left a day unanswered, option 0
// (the careful one) is taken, so a mission never gets stuck. `hide`: don't show what an option does
// (the 工班排班 puzzle).
export const INCIDENTS = {
  absent: {
    title: '承包商曠職', msg: '小咪，糟糕，今天包商的工班沒來，打電話也不接。你看怎麼辦？',
    opts: [['等他們回來', { days: 1 }, '好，那就等一天，我再去催他們。'], ['找臨時工班', { budget: -15 }, '找到隔壁區的工班了，今天照常開工！'], ['在網路上說明延誤', { days: 1, mood: 1 }, '大家看了說明都很體諒，還有人送飲料到工地。']],
  },
  pipe: {
    title: '挖到老管線和古井', msg: '挖路挖到一條圖上沒有的老管線，旁邊還有一口古井！',
    opts: [['停工請專家來看', { days: 1 }, '專家看過了，管線是廢棄的，明天可以繼續。'], ['改設計繞過去', { budget: -10 }, '設計師連夜改好了，工程照常。'], ['把古井整理成小景點', { days: 1, budget: -10, mood: 1 }, '附近的阿公阿嬤好開心，說小時候都在這口井打水。']],
  },
  price: {
    title: '材料漲價', msg: '水泥和鋼筋突然漲價，包商說要追加預算。',
    opts: [['先停工，等價格回穩', { days: 1 }, '等了一天，價格降回來一點了。'], ['照付', { budget: -20 }, '好，我請會計處理，工程不停。'], ['換便宜一點的材料', { mood: -1 }, '換了……不過已經有居民在問是不是偷工減料。']],
  },
  rain: {
    title: '午後雷陣雨', msg: '氣象說明天下午有六成機率下雷陣雨，鋪面淋到雨就要重做。',
    opts: [['明天先停工', { days: 1 }, '好，安全第一，停一天。'], ['照常施工，賭它不會下', { gamble: 0.6 }, null], ['今天加班趕進度', { budget: -10 }, '工班今天做到晚上，明天下雨也不怕了。']],
  },
  crew: {
    title: '工班排班', hide: true,
    msg: '幫我排一下工班：挖路組要先做 1 天，鋪面組要等挖路做完才能做 1 天，路燈組做 1 天、哪天做都可以。最少要幾天？',
    opts: [['照原本的，一組一組來（3 天）', {}, '好，照原本的排。'], ['2 天：路燈組跟挖路組同一天做', { days: -1 }, '對耶！這樣省了一天，工班也說好。'], ['1 天：三組全部同一天', {}, '鋪面組說挖路還沒挖完，他們沒辦法鋪啦……照原本的排吧。']],
  },
};
const M = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export function createStitch(scene, { civic, city, save, clock, mail, affinity, player, world, visitors, planner, thoughts, bubbles = null, pick = null, travel = null, phone = null, gao = null }) {
  const rand = mulberry(77);
  const root = new THREE.Group();
  scene.add(root);
  const S = () => {
    const s = save.data.stitch || (save.data.stitch = { since: null, done: [], picked: {}, active: null });
    s.done = s.done || [];
    s.picked = s.picked || {};
    return s;
  };
  const persist = () => save.update({ stitch: S() });
  const say = (t) => thoughts.say(t);
  const rank = () => { const n = S().done.length + (S().extra || 0); let r = RANKS[0]; for (const q of RANKS) if (n >= q.at) r = q; return r; };
  const appointed = () => S().since != null;

  // ---- places ----
  const PREF = { banxin: ['center', 'river', 'shop2'], sanchong: ['sanPark', 'temple', 'shop3'], shilin: ['creek', 'garden2', 'shop4'], luzhou: ['ferry', 'heritage', 'shop5'], tamsui: ['wharf', 'bridge', 'shop6'], datong: ['dock', 'dihua', 'shop7'], zhongshan: ['expo', 'blvd', 'yuanshan'], yonghe: ['park4', 'lehua', 'fuhe', 'yhGarden'], zhonghe: ['huaxin', 'zhPark', 'hongludi'], xindian: ['bitan', 'xdOld', 'hemei'], zhongzheng: ['gongguan', 'memorial', 'guling'], jingmei: ['jmRiver', 'jmNight', 'xianji'], muzha: ['zoo', 'nccu', 'mzMarket'], shenkeng: ['skOld', 'yonganju', 'skRiver'], daan: ['forest', 'yongkang', 'shida'], wanhua: ['longshan', 'bopiliao', 'ximen'] };
  const pickIn = (d) => (PREF[d] || []).find((id) => civic.sites[id]);
  const siteAt = (id) => civic.sites[id];
  const ptOf = (id, name = null) => { const s = siteAt(id); if (!s) return null; const p = s.W(0, s.lot.d / 2 + 1.5); return { x: p.x, z: p.z, name: name || (id === 'bus' ? '本里公車亭' : s.lot.name) }; };
  // a walk between two places (碧潭水岸步道, 大安綠廊): along the streets from one to the next
  function siteRoute(a, b) { return routeOf(`${a}~${b}`, ptOf(a), ptOf(b)); }
  // the bike route between two districts: along the streets from one riverside place to the next
  const routes = {};
  function bikeRoute(a, b) { return routeOf(`${a}-${b}`, ptOf(BIKE_ENDS[a]), ptOf(BIKE_ENDS[b])); }
  function routeOf(key, A, B) {
    if (routes[key] !== undefined) return routes[key];
    const r = A && B ? planner.plan(A.x, A.z, 0, B.x, B.z, false) : null;
    routes[key] = r ? { pts: r.pts.map((p) => ({ x: p.x, z: p.z, half: p.r?.half || 5 })), length: r.length, A, B } : null;
    return routes[key];
  }
  function bikePoints(a, b) {
    const r = bikeRoute(a, b);
    if (!r) return [];
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    return [{ ...r.A, name: `${r.A.name}（起點）` }, { x: mid.x, z: mid.z, name: '自行車道中段' }, { ...r.B, name: `${r.B.name}（終點）` }];
  }

  // ---- the walled-off old factory in 三重: a gap between two streets with nothing in the way ----
  const tmpS = [];
  function solidAt(x, z) {
    for (const s of city.solids.query(x - 1, z - 1, x + 1, z + 1, tmpS)) {
      if (!s.enabled || s.max.y < 0.6) continue;
      if (s.poly) { let inside = false; const poly = s.poly; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i]; const [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside; } if (inside) return true; } else if (x > s.min.x - 0.5 && x < s.max.x + 0.5 && z > s.min.z - 0.5 && z < s.max.z + 0.5) return true;
    }
    return false;
  }
  function findCorridor() {
    const c = siteAt('sanPark') || siteAt('temple');
    if (!c) return null;
    let best = null;
    const segs = city.segGrid.query(c.x - 500, c.z - 500, c.x + 500, c.z + 500);
    for (const sg of segs) {
      if (sg.road.bridge || sg.road.elevated) continue;
      const L = Math.hypot(sg.bx - sg.ax, sg.bz - sg.az);
      if (L < 30) continue;
      const ux = (sg.bx - sg.ax) / L;
      const uz = (sg.bz - sg.az) / L;
      for (let t = 12; t < L - 12; t += 16) {
        for (const side of [1, -1]) {
          const nx = -uz * side;
          const nz = ux * side;
          const x0 = sg.ax + ux * t + nx * (sg.half + 3.6);
          const z0 = sg.az + uz * t + nz * (sg.half + 3.6);
          if (Math.hypot(x0 - c.x, z0 - c.z) < 60 || Math.hypot(x0 - c.x, z0 - c.z) > 480) continue;
          // march across the block until the next street
          let hit = 0;
          for (let d = 2; d < 110; d += 2) {
            const x = x0 + nx * d;
            const z = z0 + nz * d;
            if (city.roadAt(x, z, 0.5)) { hit = d; break; }
            let bad = city.inWater(x, z);
            for (const o of [-4, 0, 4]) if (!bad && solidAt(x + ux * o, z + uz * o)) bad = true;
            if (bad) { hit = -1; break; }
          }
          if (hit < 36) continue;
          const score = Math.abs(hit - 60) + Math.hypot(x0 - c.x, z0 - c.z) * 0.05;
          if (!best || score < best.score) best = { score, x0, z0, nx, nz, ux, uz, len: hit - 3 };
        }
      }
    }
    return best;
  }
  const x = { civic, S, pickIn, bikePoints, corridorPoints: () => corridorPoints(), corridor: null };
  let corridorFound = false;
  function getCorridor() {
    if (!corridorFound) { corridorFound = true; x.corridor = findCorridor(); }
    return x.corridor;
  }
  function corridorPoints() {
    const k = getCorridor();
    if (!k) return [];
    const at = (d) => ({ x: k.x0 + k.nx * d, z: k.z0 + k.nz * d });
    return [{ ...at(-1), name: '舊工廠圍牆（這一頭）' }, { ...at(k.len / 2), name: '舊工廠圍牆（中間）' }, { ...at(k.len + 1), name: '舊工廠圍牆（另一頭）' }];
  }
  const missionPoints = (m) => {
    const pts = m.points(x) || [];
    return pts.map((p) => (typeof p === 'string' ? ptOf(p) : p)).filter(Boolean);
  };
  // (捷運路網規劃) how many districts are this player's own and open; three station lots to look at,
  // this player's own districts first
  x.ownDistricts = () => Object.keys(DISTRICTS).filter((d) => d !== 'mrt' && civic.ownOpen(d)).length;
  x.mrtPoints = () => {
    const ks = Object.keys(MRT_STATIONS).filter((k) => civic.sites[`mrt_${k}`]);
    const mine = ks.filter((k) => MRT_STATIONS[k].areas.some((a) => civic.ownOpen(a)));
    return [...mine, ...ks.filter((k) => !mine.includes(k))].slice(0, 3).map((k) => ptOf(`mrt_${k}`, `${MRT_STATIONS[k].name}站預定地`));
  };
  x.corridorPoints = corridorPoints;
  x.getCorridor = getCorridor;

  // ---- the appointment ----
  function appoint() {
    const s = S();
    s.since = clock.day;
    persist();
    if (gao?.present) bubbles?.show(gao.speaker, '太好了！明天開始就拜託你了，幕僚！', 5.2, 4);
    else say('高市長：「小咪，我想請你當我的幕僚，幫我把各區縫起來。酬勞不會虧待你的。」');
    mail?.post({
      id: 'stitchAppoint', title: '市長幕僚任命書', from: '高市長', date: `第 ${clock.day} 天`,
      body: '林慢慢你好：\n\n這陣子看你把城市一塊一塊蓋起來，我想請你當我的「市長幕僚」，負責各區的「縫合計畫」：把被河、大馬路和圍牆切開的地方接起來。\n\n你不用出錢，市府出錢，你出力：去現場看看、聽聽居民怎麼說，再幫我選一個方案。每完成一項都有酬勞，表現好還會升職，每天也有幕僚津貼。\n\n任務都在「城市建設」裡的「📋 縫合計畫」。拜託你了！\n\n高市長',
    });
  }

  // The offer (James 2026-12-05 「把縫合計畫的高市長好感度拔除 三重開區超過80%後 晚上7點高市長下班回家就會找小咪
  // 入職 如果小咪拒絕 高市長就會每天一直問問到小咪答應為止」): no ♥ needed any more. Once 三重 is open and ≥80% of
  // its lots are built, from 19:00 the first time he's home with the cat he walks up and asks; a no (or 算了)
  // and he asks again the next evening, a little more pleading each time.
  const ASKS = [
    '小咪，我想請你當我的「市長幕僚」，幫我把各區縫起來：市府出錢，你出力，完工有酬勞，每天還有津貼。好不好？',
    '小咪，昨天的事你考慮得怎麼樣？幕僚的位子我一直幫你留著。',
    '我又來了。市府真的需要你，附近的居民也都說你最懂他們。',
    '拜託拜託，市長今天特地早點下班回來問你的。',
    '我把幕僚的名牌都做好了，上面寫你的名字喔……',
    '小咪，我不會放棄的。市長最擅長的就是一直拜託。',
    '你答應的話，我每天幫你泡一杯茶？兩杯也可以。',
    '連拉拉都說：「你就答應他吧，不然他每天都來。」',
  ];
  const NO = ['好吧……那我明天再來問。', '沒關係，我很有耐心的。明天見。', '唉……市長的心碎了一點點。明天再問。', '我先去寫公文，明天再來拜託你。'];
  // (永和線的支線, James 2026-12-05: or 木柵, for a 永和 player whose 新店 the other player took)
  // (永和起始線, James 2026-12-05: a player who started in 永和 is asked once 新店 is 80% built. Only
  // this player's own builds count, 「縫合計畫應該是做完前置的人才能接取」)
  const readyIn = (d) => {
    const all = LOTS.filter((l) => l.district === d && !l.bonus).length;
    return civic.ownOpen(d) && all > 0 && civic.ownCount(d) >= Math.ceil(all * 0.8);
  };
  const sanchongReady = () => readyIn('sanchong') || readyIn('xindian') || readyIn('muzha');
  let asking = false;
  function offer() {
    const s = S();
    if (asking || s.asked === clock.day || clock.hour < 19 || clock.hour >= 23) return;
    if (!gao?.present || !gao.catHome || !sanchongReady()) return;
    const ok = gao.approach(() => {
      asking = false;
      s.asked = clock.day;
      s.asks = (s.asks || 0) + 1;
      persist();
      const line = ASKS[Math.min(s.asks - 1, ASKS.length - 1)];
      bubbles?.show(gao.speaker, line.length > 26 ? `${line.slice(0, 24)}……` : line, 5.2, 4);
      play('chime');
      pick?.(`高市長：「${line}」`, [
        { label: '好，我答應！', run: appoint },
        { label: '讓我再想想', run: () => { const t = NO[(s.asks - 1) % NO.length]; bubbles?.show(gao.speaker, t, 5.2, 3.5); } },
      ]);
    });
    if (ok) asking = true;
  }

  // ---- the survey shots, the residents and the 座談會 for the active mission ----
  // Every spot is put on the pavement of the nearest street, so it can be walked to.
  function onWalk(tx, tz) {
    const r = planner.nearestRoad(tx, tz, 60);
    if (!r) return { x: tx, z: tz };
    const nx = Math.cos(r.heading);
    const nz = -Math.sin(r.heading);
    const side = Math.sign((tx - r.x) * nx + (tz - r.z) * nz) || 1;
    const off = (r.road.half || 5) + 1.3;
    // (James 2026-12-06「有些縫合計畫無法自動尋路」) never inside something solid (a building right on
    // the kerb): the other side of the street, or a little further along it
    const ux = Math.sin(r.heading);
    const uz = Math.cos(r.heading);
    for (const [sd, along] of [[side, 0], [-side, 0], [side, 8], [side, -8], [-side, 8], [-side, -8], [side, 16], [side, -16], [-side, 16], [-side, -16]]) {
      const x = r.x + nx * sd * off + ux * along;
      const z = r.z + nz * sd * off + uz * along;
      if (!solidAt(x, z) && !city.inWater(x, z)) return { x, z };
    }
    return { x: r.x + nx * side * off, z: r.z + nz * side * off };
  }
  const spotCache = new Map();
  function spotsOf(id) {
    if (spotCache.has(id)) return spotCache.get(id);
    const m = M[id];
    const pts = missionPoints(m);
    if (pts.length < 3) return null;
    const shots = [];
    pts.forEach((p, pi) => {
      for (let j = 0; j < 3; j++) {
        const ang = pi * 1.3 + j * 2.09;
        const rad = 8 + j * 6;
        const q = onWalk(p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad);
        shots.push({ ...q, p: pi, j, name: p.name, text: m.look[pi]?.[j] || '' });
      }
    });
    const people = m.people.map((who, i) => {
      const p = pts[i % 3];
      const ang = i * 2.4 + 0.7;
      const q = onWalk(p.x + Math.cos(ang) * (12 + (i % 2) * 8), p.z + Math.sin(ang) * (12 + (i % 2) * 8));
      return { ...q, p: i % 3, name: p.name };
    });
    const meet = { ...onWalk(pts[0].x + 4, pts[0].z - 4), name: pts[0].name };
    const out = { shots, people, meet };
    spotCache.set(id, out);
    return out;
  }
  const markGroup = new THREE.Group();
  root.add(markGroup);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffcc40', transparent: true, opacity: 0.75 });
  let marks = [];
  let residents = [];
  let markKey = '';
  function clearMarks() {
    for (const o of marks) markGroup.remove(o);
    marks = [];
    for (const r of residents) { root.remove(r.group); r.dispose(); bubbles?.drop(r); }
    residents = [];
  }
  function flagAt(p, small = false) {
    const g = new THREE.Group();
    const k = small ? 0.6 : 1;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4 * k, 0.18, 6, 24), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5 * k, 6), toon('#7a5a3e'));
    pole.position.y = 2.5 * k;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6 * k, 1 * k, 0.05), toon('#ffcc40'));
    flag.position.set(0.8 * k, 4.4 * k, 0);
    g.add(ring, pole, flag);
    if (small) {
      // a little camera over the spot: something to photograph here
      const cam = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.35), toon('#3a3a3a'));
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 10), toon('#9ac0e0'));
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.25;
      cam.add(body, lens);
      cam.position.y = 4.2;
      g.add(cam);
    }
    g.position.set(p.x, 0, p.z);
    markGroup.add(g);
    marks.push(g);
    return g;
  }
  function personAt(p, data, i, bang = true) {
    const person = makePerson(rand, false);
    if (bang) {
      const ex = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), new THREE.MeshBasicMaterial({ color: '#ffcc40' }));
      ex.position.y = person.height + 1.2;
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: '#ffcc40' }));
      dot.position.y = person.height + 0.35;
      person.group.add(ex, dot);
    }
    person.x = p.x;
    person.z = p.z;
    person.group.position.set(p.x, 0, p.z);
    person.group.rotation.y = rand() * Math.PI * 2;
    Object.assign(person, data, { i });
    root.add(person.group);
    residents.push(person);
    return person;
  }
  function drawMarks() {
    const a = S().active;
    const key = a ? `${a.id}|${a.step}|${a.seen.length}|${a.talked.length}` : '';
    if (key === markKey) return;
    markKey = key;
    clearMarks();
    if (!a) return;
    const m = M[a.id];
    const sp = spotsOf(a.id);
    if (!sp) return;
    if (a.step === 0) sp.shots.forEach((q, i) => { if (!a.seen.includes(i)) flagAt(q, true); });
    else if (a.step === 1) m.people.forEach((who, i) => { if (!a.talked.includes(i)) personAt(sp.people[i], who, i); });
    else if (a.step === 2) {
      // the residents come together for the 座談會
      flagAt(sp.meet);
      m.people.forEach((who, i) => {
        const ang = (i / m.people.length) * Math.PI * 2;
        const p = personAt({ x: sp.meet.x + Math.cos(ang) * 3.2, z: sp.meet.z + Math.sin(ang) * 3.2 }, who, i, false);
        p.group.rotation.y = Math.atan2(sp.meet.x - p.x, sp.meet.z - p.z);
      });
    }
  }
  const near = (list, r) => {
    let best = null;
    let bd = r;
    for (const q of list) { const d = Math.hypot(q.x - player.pos.x, q.z - player.pos.z); if (d < bd) { bd = d; best = q; } }
    return best;
  };
  const active = (step) => { const a = S().active; return a && a.step === step ? a : null; };
  const shotNear = () => { const a = active(0); if (!a) return null; const sp = spotsOf(a.id); if (!sp) return null; return near(sp.shots.filter((_, i) => !a.seen.includes(i)), 5); };
  const residentNear = () => (active(1) ? near(residents, 5) : null);
  const meetNear = () => { const a = active(2); if (!a) return null; const sp = spotsOf(a.id); return sp && Math.hypot(sp.meet.x - player.pos.x, sp.meet.z - player.pos.z) < 8 ? sp.meet : null; };
  if (world) {
    world.interactables.push({
      name: 'stitchPhoto', y: 0, r: 5,
      get x() { return shotNear()?.x ?? 1e9; },
      get z() { return shotNear()?.z ?? 1e9; },
      enabled: () => !!shotNear(),
      label: '📷 拍照記錄（縫合計畫調查）',
      run: () => snap(shotNear()),
    });
    world.interactables.push({
      name: 'stitchTalk', y: 0, r: 5,
      get x() { return residentNear()?.x ?? 1e9; },
      get z() { return residentNear()?.z ?? 1e9; },
      enabled: () => !!residentNear(),
      label: '❗ 聽聽居民怎麼說（縫合計畫）',
      run: () => talkTo(residentNear()),
    });
    world.interactables.push({
      name: 'stitchMeet', y: 0, r: 8,
      get x() { return meetNear()?.x ?? 1e9; },
      get z() { return meetNear()?.z ?? 1e9; },
      enabled: () => !!meetNear(),
      label: '🗣 開居民座談會（縫合計畫）',
      run: () => meeting(),
    });
  }
  function snap(q) {
    const a = active(0);
    if (!q || !a) return;
    const sp = spotsOf(a.id);
    const i = sp.shots.indexOf(q);
    if (i < 0 || a.seen.includes(i)) return;
    a.seen.push(i);
    play('shutter');
    say(`（拍照）${q.name}：${q.text}。（${a.seen.length}/${sp.shots.length}）`);
    if (a.seen.length >= sp.shots.length) { a.step = 1; say('現場都拍好了。接下來去聽聽附近居民怎麼說（頭上有❗的人）。'); }
    persist();
  }
  // a resident says something; 小咪 picks what to ask (two of the three questions get nowhere)
  function talkTo(r) {
    const a = active(1);
    if (!r || !a) return;
    const ask = (list) => pick(`${r.who}：「${r.say}」<br><small>要問什麼？</small>`, list.map((q) => ({
      label: q.text,
      run: () => {
        if (q.good) {
          bubbles?.show(r, r.ans, r.height + 0.6, 5);
          play('paper');
          say(`（記在筆記本）${r.who}：「${r.ans}」`);
          if (!a.talked.includes(r.i)) a.talked.push(r.i);
          if (a.talked.length >= M[a.id].people.length) { a.step = 2; say('大家的意見都聽到了。回到第一個地點，開一場居民座談會（地圖上有標）。'); }
          persist();
        } else {
          bubbles?.show(r, q.ans, r.height + 0.6, 3);
          say(`${r.who}：「${q.ans}」`);
          setTimeout(() => ask(list.filter((x) => x !== q)), 1500);
        }
      },
    })));
    bubbles?.show(r, r.say, r.height + 0.6, 4);
    const small = [SMALLTALK[(r.i * 3 + a.id.length) % SMALLTALK.length], SMALLTALK[(r.i * 3 + a.id.length + 4) % SMALLTALK.length]];
    const qs = [{ text: r.ask, good: true }, ...small.map(([text, ans]) => ({ text, ans }))];
    qs.sort(() => Math.random() - 0.5);
    if (pick) ask(qs);
    else qs.find((q) => q.good) && (a.talked.includes(r.i) || a.talked.push(r.i));
  }
  // 居民座談會: the residents ask 3 things back; what they told 小咪 is the answer. Right answers
  // are the 民意 the job starts with (1–3★)
  function meeting(answers = null) {
    const a = active(2);
    if (!a) return;
    const qs = M[a.id].people.filter((p) => p.quiz).slice(0, 3);
    let i = 0;
    let right = 0;
    const end = () => {
      a.mood = Math.max(1, right);
      a.step = 3;
      persist();
      play(right >= 2 ? 'chime' : 'paper');
      say(`座談會結束：答對 ${right}/${qs.length}，民意 ${stars(a.mood)}。打開「城市建設」的「📋 縫合計畫」選一個方案。`);
    };
    const next = () => {
      if (i >= qs.length) { end(); return; }
      const [q, ans, w1, w2] = qs[i].quiz;
      i++;
      const opts = [ans, w1, w2].sort(() => Math.random() - 0.5);
      const answer = (t) => {
        if (t === ans) { right++; play('ding'); say(`居民點點頭：「對對對，就是${ans}。」`); }
        else say(`居民搖搖頭：「不是啦，是${ans}。」`);
      };
      if (answers) { answer(answers[i - 1] ? ans : w1); next(); return; }
      pick(`🗣 居民座談會（${i}/${qs.length}）<br>${q}`, opts.map((t) => ({ label: t, run: () => { answer(t); setTimeout(next, 1400); } })));
    };
    say('大家都到齊了。座談會開始，居民有幾個問題想問你。');
    if (!pick && !answers) { end(); return; }
    next();
  }
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

  // ---- what's been stitched: drawn in the city ----
  const done = (id) => S().done.includes(id);
  const builtGroup = new THREE.Group();
  root.add(builtGroup);
  let builtKey = '';
  const wallSolids = [];
  const lanes = []; // { pts, A, B } finished bike pieces
  const stations = []; // { x, z, name }
  let walkway = null; // { A, B } the corridor, open
  function drawBuilt() {
    const s = S();
    const key = `${s.done.join(',')}|${JSON.stringify(s.picked)}|${appointed()}`;
    if (key === builtKey) return;
    builtKey = key;
    while (builtGroup.children.length) builtGroup.remove(builtGroup.children[0]);
    for (const b of wallSolids) b.enabled = false;
    wallSolids.length = 0;
    lanes.length = 0;
    stations.length = 0;
    walkway = null;
    // bike lanes
    for (const [id, a, b] of [['bike1', 'banxin', 'sanchong'], ['bike2', 'sanchong', 'luzhou'], ['bike3', 'luzhou', 'tamsui'], ['bike4', 'sanchong', 'datong'], ['xdBike', 'yonghe', 'xindian'], ['ggLink', 'xindian', 'zhongzheng'], ['hzBike', 'yonghe', 'wanhua'], ['jmBike', 'yonghe', 'jingmei']]) {
      if (!done(id)) continue;
      const r = bikeRoute(a, b);
      if (!r) continue;
      const color = (LANE_OPTS[s.picked[id]] || LANE_OPTS.red).color;
      builtGroup.add(laneMesh(r.pts, color));
      lanes.push(r);
      for (const end of [r.A, r.B]) if (!stations.some((q) => Math.hypot(q.x - end.x, q.z - end.z) < 20)) { stations.push({ x: end.x, z: end.z, name: end.name }); builtGroup.add(stationMesh(end)); }
    }
    // 永和起始線: 碧潭水岸步道 and the 大安 green way, a coloured path along the streets between the places
    for (const [id, a, b] of [['bitanWalk', 'bitan', 'hemei'], ['forestGreen', 'memorial', 'forest'], ['xianjiWalk', 'jmRiver', 'xianji'], ['skWalk', 'skOld', 'skRiver']]) {
      if (!done(id)) continue;
      const r = siteRoute(a, b);
      if (r) builtGroup.add(laneMesh(r.pts, (M[id].opts[s.picked[id]] || Object.values(M[id].opts)[0]).color));
    }
    // the old factory: walls until the job is done, then the way through
    const k = appointed() ? getCorridor() : null;
    if (k) {
      if (done('wall')) { builtGroup.add(corridorMesh(k, s.picked.wall || 'green')); walkway = k; }
      else builtGroup.add(factoryWalls(k));
    }
    // 大稻埕堤防彩繪: the levee wall behind the 台北橋河濱步道, painted
    if (done('mural') && siteAt('tpBridge')) builtGroup.add(muralMesh(siteAt('tpBridge'), M.mural.opts[s.picked.mural] || M.mural.opts.sails));
    if (wallSolids.length) city.addColliders(wallSolids);
  }
  function muralMesh(site, opt) {
    const g = new THREE.Group();
    const p = site.W(0, -4.4);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = site.g.rotation.y;
    const add = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, toon(c)); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(34, 2.6, 0.6), '#b8b2a6', 0, 1.3, -0.4);
    const [a, b, c] = opt.colors;
    for (let k = 0; k < 17; k++) {
      const x = -16 + k * 2;
      add(new THREE.BoxGeometry(2, 2.2, 0.05), k % 2 ? a : b, x + 1, 1.3, -0.07);
      if (k % 3 === 0) add(new THREE.CircleGeometry(0.55, 14), c, x + 1, 1.5, -0.04);
      if (k % 3 === 1) add(new THREE.ConeGeometry(0.5, 1, 3), c, x + 1, 1.3, -0.04).scale.z = 0.05;
    }
    return g;
  }
  function laneMesh(pts, color) {
    const pos = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 0.5) continue;
      const ux = (b.x - a.x) / L;
      const uz = (b.z - a.z) / L;
      const off = Math.max(2, (a.half || 5) - 1.4);
      const rx = -uz;
      const rz = ux;
      const q = (p, o) => [p.x + rx * o, 0.04, p.z + rz * o];
      const a1 = q(a, off - 1.1);
      const a2 = q(a, off + 0.6);
      const b1 = q(b, off - 1.1);
      const b2 = q(b, off + 0.6);
      pos.push(...a1, ...b1, ...a2, ...a2, ...b1, ...b2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true;
    return m;
  }
  function stationMesh(p) {
    const g = new THREE.Group();
    const y = toon('#f0b030');
    const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(6, 0.2, 0.3), y, 0, 0.9, 0);
    for (const px of [-2.6, 2.6]) add(new THREE.BoxGeometry(0.2, 1, 0.2), y, px, 0.5, 0);
    add(new THREE.BoxGeometry(0.8, 2.2, 0.5), y, 3.4, 1.1, 0);
    add(new THREE.BoxGeometry(0.6, 0.5, 0.06), toon('#ffffff'), 3.4, 1.8, 0.28);
    for (const px of [-1.8, 0, 1.8]) {
      add(new THREE.TorusGeometry(0.45, 0.08, 6, 14), toon('#3a3a3a'), px - 0.5, 0.5, 0.6).rotation.y = Math.PI / 2;
      add(new THREE.TorusGeometry(0.45, 0.08, 6, 14), toon('#3a3a3a'), px + 0.5, 0.5, 0.6).rotation.y = Math.PI / 2;
      add(new THREE.BoxGeometry(1.1, 0.1, 0.1), y, px, 0.8, 0.6).rotation.y = Math.PI / 2;
    }
    g.position.set(p.x, 0, p.z);
    return g;
  }
  function frame(k) {
    const g = new THREE.Group();
    g.position.set(k.x0, 0, k.z0);
    g.rotation.y = Math.atan2(k.nx, k.nz); // local +z runs across the block
    return g;
  }
  function addBox(g, k, w, h, d, c, lx, ly, lz, solid = false) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c));
    o.position.set(lx, ly, lz);
    o.castShadow = true;
    o.receiveShadow = true;
    g.add(o);
    if (solid) {
      // in world space (the frame turns with the corridor)
      // local +z is (nx, nz), local +x is (nz, −nx)
      const cx = k.x0 + k.nz * lx + k.nx * lz;
      const cz = k.z0 - k.nx * lx + k.nz * lz;
      const c2 = Math.abs(Math.cos(g.rotation.y));
      const s2 = Math.abs(Math.sin(g.rotation.y));
      const ex = (c2 * w + s2 * d) / 2;
      const ez = (s2 * w + c2 * d) / 2;
      wallSolids.push({ min: new THREE.Vector3(cx - ex, 0, cz - ez), max: new THREE.Vector3(cx + ex, h, cz + ez), enabled: true });
    }
    return o;
  }
  function factoryWalls(k) {
    const g = frame(k);
    const L = k.len;
    // concrete walls on all four sides, a rusty gate chained shut, the old shed behind
    addBox(g, k, 12, 3.2, 0.4, '#9a9690', 0, 1.6, 0, true);
    addBox(g, k, 12, 3.2, 0.4, '#9a9690', 0, 1.6, L, true);
    addBox(g, k, 0.4, 3.2, L, '#9a9690', -6, 1.6, L / 2, true);
    addBox(g, k, 0.4, 3.2, L, '#9a9690', 6, 1.6, L / 2, true);
    addBox(g, k, 3, 2.6, 0.12, '#8a5a3a', 0, 1.3, -0.3);
    addBox(g, k, 8, 4.5, Math.min(14, L * 0.4), '#7a7670', 0, 2.25, L / 2);
    for (const z of [0, L]) for (let x2 = -5.6; x2 <= 5.6; x2 += 0.8) addBox(g, k, 0.06, 0.4, 0.06, '#5a5a5a', x2, 3.4, z);
    return g;
  }
  function corridorMesh(k, opt) {
    const g = frame(k);
    const L = k.len;
    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.6, L + 2).rotateX(-Math.PI / 2), toon(opt === 'art' ? '#d8cbb8' : '#c9b89a'));
    path.position.set(0, 0.05, L / 2);
    path.receiveShadow = true;
    g.add(path);
    for (const sx of [-1, 1]) {
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(4, L).rotateX(-Math.PI / 2), toon('#86b860'));
      grass.position.set(sx * 3.9, 0.04, L / 2);
      g.add(grass);
    }
    for (let z = 4; z < L - 2; z += 9) {
      if (opt !== 'art') { addBox(g, k, 0.3, 2.2, 0.3, '#6b5040', -4.2, 1.1, z); const t = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), toon('#4f8a3a')); t.position.set(-4.2, 2.9, z); g.add(t); }
      addBox(g, k, 0.12, 3.4, 0.12, '#3a3a3a', 2.2, 1.7, z + 4);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff1c9' }));
      lamp.position.set(2.2, 3.5, z + 4);
      g.add(lamp);
      addBox(g, k, 1.8, 0.45, 0.6, '#a0764a', 4.2, 0.45, z + 2);
    }
    if (opt === 'park') {
      addBox(g, k, 2.4, 2, 2.4, '#e0b030', 4.4, 1, L / 2);
      const slide = addBox(g, k, 0.9, 0.12, 3.6, '#d0574a', 4.4, 1, L / 2 + 2.6);
      slide.rotation.x = 0.45;
    }
    if (opt === 'art') {
      const cols = ['#e06a8a', '#5a8ad0', '#f0c040', '#6fb06a', '#b07ad0'];
      for (const sx of [-1, 1]) for (let z = 1; z < L - 1; z += 4) addBox(g, k, 0.3, 2.6, 3.8, cols[Math.floor(z / 4 + (sx > 0 ? 2 : 0)) % cols.length], sx * 6, 1.3, z + 1.9);
    }
    return g;
  }

  // ---- people on what's been stitched: cyclists on the lanes, walkers through the corridor ----
  const movers = [];
  const bikeMat = toon('#3a3a3a');
  function makeRider() {
    const p = makePerson(rand, false);
    const bike = new THREE.Group();
    for (const z of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 14), bikeMat); w.rotation.y = Math.PI / 2; w.position.set(0, 0.55, z); bike.add(w); }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.8), toon(rand() < 0.5 ? '#f0b030' : '#d0574a'));
    fr.position.y = 0.9;
    bike.add(fr);
    p.group.add(bike);
    p.group.children[0].position.y = -0.6; // the body sits lower, on the saddle
    p.legs.forEach((l) => { l.position.y -= 0.6; });
    return p;
  }
  function updateMovers(dt) {
    const want = [];
    for (const r of lanes) { const near = r.pts.some((q, i) => i % 4 === 0 && Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < 220); if (near) want.push({ kind: 'bike', r, n: 4 }); }
    if (walkway && Math.hypot(walkway.x0 - player.pos.x, walkway.z0 - player.pos.z) < 220) want.push({ kind: 'walk', k: walkway, n: 4 });
    for (const w of want) {
      const have = movers.filter((m) => m.src === (w.r || w.k)).length;
      if (have < w.n) {
        const p = w.kind === 'bike' ? makeRider() : makePerson(rand, false);
        root.add(p.group);
        const len = w.kind === 'bike' ? w.r.length : w.k.len;
        movers.push({ ...p, kind: w.kind, src: w.r || w.k, s: rand() * len, dir: rand() < 0.5 ? 1 : -1, speed: w.kind === 'bike' ? 7 + rand() * 3 : 1.6 + rand() * 0.6, phase: rand() * 6 });
      }
    }
    for (let i = movers.length - 1; i >= 0; i--) {
      const m = movers[i];
      if (!want.some((w) => (w.r || w.k) === m.src)) { root.remove(m.group); m.dispose(); movers.splice(i, 1); continue; }
      const len = m.kind === 'bike' ? m.src.length : m.src.len;
      m.s += m.speed * dt * m.dir;
      if (m.s < 0 || m.s > len) { m.dir = -m.dir; m.s = Math.max(0, Math.min(len, m.s)); }
      let px;
      let pz;
      let hd;
      if (m.kind === 'bike') {
        const pts = m.src.pts;
        let acc = 0;
        let k = 0;
        for (; k < pts.length - 1; k++) { const L = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z); if (acc + L >= m.s) break; acc += L; }
        const a = pts[Math.min(k, pts.length - 2)];
        const b = pts[Math.min(k + 1, pts.length - 1)];
        const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const t = Math.min(1, (m.s - acc) / L);
        const ux = (b.x - a.x) / L;
        const uz = (b.z - a.z) / L;
        const off = Math.max(2, (a.half || 5) - 1.7) + (m.dir > 0 ? 0 : 0.8);
        px = a.x + (b.x - a.x) * t - uz * off;
        pz = a.z + (b.z - a.z) * t + ux * off;
        hd = Math.atan2(ux * m.dir, uz * m.dir);
      } else {
        const k = m.src;
        const lat = m.dir > 0 ? -0.8 : 0.8;
        px = k.x0 + k.nx * m.s - k.nz * lat;
        pz = k.z0 + k.nz * m.s + k.nx * lat;
        hd = Math.atan2(k.nx * m.dir, k.nz * m.dir);
      }
      m.x = px;
      m.z = pz;
      m.phase += dt * (m.kind === 'bike' ? 6 : m.speed * 3.2);
      const sw = Math.sin(m.phase) * 0.5;
      m.legs[0].rotation.x = sw;
      m.legs[1].rotation.x = -sw;
      m.group.position.set(px, 0, pz);
      m.group.rotation.y = hd;
    }
  }

  // ---- YouBike: ride from a station to any station along the finished lanes ----
  if (world) {
    world.interactables.push({
      name: 'youbike', y: 0, r: 6,
      get x() { return nearStation()?.x ?? 1e9; },
      get z() { return nearStation()?.z ?? 1e9; },
      enabled: () => stations.length > 1 && !!nearStation(),
      label: '🚲 騎 YouBike（1 條）',
      run: () => bikeTo(),
    });
  }
  function nearStation() {
    let best = null;
    let bd = 8;
    for (const s of stations) { const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function bikeTo() {
    const here = nearStation();
    if (!here) return;
    // the stations are in a row along the river: add up the lanes between
    const order = [];
    for (const r of lanes) for (const e of [r.A, r.B]) { const st = stations.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 20); if (st && !order.includes(st)) order.push(st); }
    const lenBetween = (i, j) => { let L = 0; for (let k = Math.min(i, j); k < Math.max(i, j); k++) L += lanes[k]?.length || 0; return L; };
    const hi = order.indexOf(here);
    const opts = order.filter((q) => q !== here).map((q) => {
      const min = Math.max(1, Math.round(lenBetween(hi, order.indexOf(q)) / 9 / 2)); // ~9 units a second
      return { label: `${q.name}（約 ${min} 分鐘）`, run: () => {
        if ((save.data.fish || 0) < 1) { say('身上連 1 條小魚乾都沒有……'); return; }
        save.addFish(-1);
        travel?.({ x: q.x + 3, z: q.z + 3 }, min, q.name, 'bike');
      } };
    });
    pick?.('🚲 YouBike，要騎到哪一站？', opts);
  }

  // ---- the bus network (公車路網 done): three lines that meet ----
  if (visitors) {
    visitors.setLines(() => {
      const live = (id) => civic.sites[id] && civic.built(id);
      const out = [];
      // 中永和公車路網 (永和起始線)
      if (done('zyBus') && civic.built('yhBus')) {
        const o2 = M.zyBus.opts[S().picked.zyBus] || M.zyBus.opts.blue;
        const stop2 = (d) => (PREF[d] || []).find((id) => civic.sites[id] && civic.built(id));
        const yh = ['yhBus', ...['yhGarden', 'yhCats', 'park4', 'lehua', 'fuhe'].filter(live).slice(0, 3)];
        const zy = ['yhBus', ...['zhonghe', 'xindian', 'zhongzheng', 'daan', 'jingmei', 'muzha', 'shenkeng'].filter((d) => civic.districtOpen(d)).map(stop2).filter(Boolean)];
        if (yh.length >= 2) out.push({ name: '永和環線', color: o2.color, every: o2.every, ids: yh });
        if (zy.length >= 2) out.push({ name: '中永和線', color: o2.color, every: o2.every, ids: zy });
      }
      // 貓纜接駁公車 (支線)
      if (done('mzBus')) {
        const o3 = M.mzBus.opts[S().picked.mzBus] || M.mzBus.opts.panda;
        const mz = ['mzMarket', 'nccu', 'zoo'].filter((id) => civic.sites[id]);
        if (mz.length >= 2) out.push({ name: '貓纜接駁線', color: o3.color, every: o3.every, ids: mz });
      }
      if (!done('bus') || !civic.built('bus')) return out.length ? out : null;
      const o = M.bus.opts[S().picked.bus] || M.bus.opts.blue;
      const home = ['bus', ...['play', 'garden', 'cats', 'shop', 'lamp'].filter(live).slice(0, 3)];
      const open = (d) => civic.districtOpen(d);
      const stop = (d) => (PREF[d] || []).find((id) => civic.sites[id] && civic.built(id)) || pickIn(d);
      const l2 = ['bus', ...['banxin', 'sanchong', 'shilin'].filter(open).map(stop).filter(Boolean)];
      const l3 = [stop('sanchong'), ...['luzhou', 'tamsui'].filter(open).map(stop)].filter(Boolean);
      if (home.length >= 2) out.push({ name: '本里環線', color: o.color, every: o.every, ids: home });
      if (l2.length >= 2) out.push({ name: '板橋三重線', color: o.color, every: o.every, ids: l2 });
      if (l3.length >= 2) out.push({ name: '河岸線', color: o.color, every: o.every, ids: l3 });
      return out.length ? out : null;
    });
  }
  civic.setRateBonus((id) => ((done('bus') || done('zyBus') || done('mzBus')) && visitors?.stopIds().includes(id) ? 0.005 : 0));
  civic.setExtraPay((days) => (appointed() ? [{ head: '市長幕僚', text: `${rank().name}津貼（每天 ${rank().pay} 條${days > 1 ? ` × ${days} 天` : ''}）`, n: rank().pay * days }] : []));

  // ---- the panel tab ----
  const stepNames = ['調查', '聽居民', '座談會', '提案', '施工'];
  const effText = (e) => [
    e.days ? `工期 ${e.days > 0 ? '+' : '−'}${Math.abs(e.days)} 天` : '',
    e.budget ? `預算 −${-e.budget}%` : '',
    e.mood ? `民意 ${e.mood > 0 ? '+' : '−'}1★` : '',
    e.gamble ? `${Math.round(e.gamble * 10)} 成會下雨，下了就 +1 天` : '',
  ].filter(Boolean).join('、');
  const optLabel = (inc, o) => (inc.hide || !effText(o[1]) ? o[0] : `${o[0]}（${effText(o[1])}）`);
  civic.addTab({
    key: 'stitch',
    label: () => (appointed() ? '📋 縫合計畫' : null),
    foot: '縫合計畫是市府出錢、你出力：調查拍照、聽居民說、開座談會、選方案；施工時高市長會傳訊息問你怎麼處理突發狀況。一次進行一項。',
    render({ row, go, rerender }) {
      const s = S();
      const r = rank();
      const nx = RANKS[RANKS.indexOf(r) + 1];
      const steps = s.done.length + (s.extra || 0);
      row(`🎖 ${r.name}`, `已完成 ${s.done.length} 項縫合${s.extra ? `（民意滿分多算 ${s.extra} 步）` : ''}・每天津貼 ${r.pay} 條（寫在回饋金的信裡）${nx ? `<br>再 ${nx.at - steps} 步升為${nx.name}（津貼 ${nx.pay} 條）` : ''}`, []);
      const a = s.active;
      if (a) {
        const m = M[a.id];
        const sp = spotsOf(a.id);
        const stepLine = stepNames.map((n, i) => `${i < a.step ? '✅' : i === a.step ? '👉' : '⬜'} ${n}`).join('　');
        row(`進行中：${m.name}`, `${m.brief}<br>${stepLine}<br>酬勞 ${m.reward} 條`, []);
        if (!sp) return;
        const goTo = (q, name) => ['📍 前往', () => go({ name, x: q.x, z: q.z }), true];
        if (a.step === 0) {
          missionPoints(m).forEach((p, pi) => {
            const mine = sp.shots.map((q, i) => ({ q, i })).filter((o) => o.q.p === pi);
            const left = mine.filter((o) => !a.seen.includes(o.i));
            row(`${left.length ? '⬜' : '✅'} 調查：${p.name}`, `📷 ${mine.length - left.length}/${mine.length}　${mine.filter((o) => a.seen.includes(o.i)).map((o) => o.q.text).join('、') || '走到有相機的黃旗子，按「拍照記錄」。'}`, left.length ? [goTo(left[0].q, p.name)] : []);
          });
        } else if (a.step === 1) {
          m.people.forEach((who, i) => {
            const q = sp.people[i];
            const ok = a.talked.includes(i);
            row(`${ok ? '✅' : '⬜'} ${who.who}（${q.name}附近）`, ok ? `「${who.ans}」` : '頭上有「❗」的人，走過去問對問題。', ok ? [] : [goTo(q, who.who)]);
          });
        } else if (a.step === 2) {
          row('🗣 居民座談會', `大家在${sp.meet.name}等你。座談會上居民會問你 3 個問題，答案都在他們跟你說過的話裡。答對越多，民意越高。`, [goTo(sp.meet, '居民座談會')]);
        } else if (a.step === 3) {
          row('民意', `${stars(a.mood || 1)}（座談會答對 ${a.mood || 1} 題以上）`, []);
          for (const [k, o] of Object.entries(m.opts)) row(o.name, o.desc, [['選這個', () => choose(k), true]]);
        } else if (a.step === 4) {
          const late = a.late || 0;
          row('🚧 施工中', `${m.opts[s.picked[a.id]]?.name || ''}・第 ${Math.floor(a.due / 1440) + 1} 天早上 7 點完工<br>🗓 工期 ${late > 0 ? `晚 ${late} 天` : late < 0 ? `提早 ${-late} 天` : '照進度'}　💰 預算剩 ${a.budget}%（剩越多獎金越多）　❤️ 民意 ${stars(a.mood)}`, []);
          (a.inc || []).forEach((inc, i) => {
            if (!inc.sent) return;
            const I = INCIDENTS[inc.k];
            if (inc.pick != null) row(`✅ ${I.title}`, `選了「${I.opts[inc.pick][0]}」${inc.auto ? '（沒回覆，照保守的做）' : ''}`, []);
            else row(`📱 ${I.title}（高市長在等你回覆）`, `${I.msg}<br><small>一天內沒回覆，就照第一個（保守的）做法。</small>`, I.opts.map((o, j) => [optLabel(I, o), () => { resolve(i, j); rerender(); }, true]));
          });
        }
        return;
      }
      // (a player who started in 永和 sees the 永和 line's missions first)
      const yh = civic.starter('yonghe');
      for (const m of [...MISSIONS].sort((a, b) => (yh ? (b.line === 'yonghe') - (a.line === 'yonghe') : 0))) {
        if (s.done.includes(m.id)) { const g = s.grade?.[m.id]; row(`✅ ${m.name}`, `${m.opts[s.picked[m.id]]?.name || ''}・領了 ${g?.paid || m.reward} 條${g ? `・民意 ${stars(g.mood)}` : ''}`, []); continue; }
        const why = m.need(x);
        row(`${why ? '🔒 ' : ''}${m.name}`, `${m.brief}<br>酬勞 ${m.reward} 條（預算省下來最多再加三成）・施工 ${m.days} 天${why ? `<br>${why}` : ''}`, why ? [] : [['接下任務', () => { start(m.id); rerender(); }, true]]);
      }
    },
  });
  function start(id) {
    const s = S();
    if (s.active) return;
    s.active = { id, step: 0, seen: [], talked: [], due: null };
    persist();
    say(`接下「${M[id].name}」。先去地圖上有相機的黃旗子那裡拍照調查。`);
  }
  function choose(k) {
    const s = S();
    const a = s.active;
    if (!a || a.step !== 3) return;
    const m = M[a.id];
    s.picked[a.id] = k;
    a.step = 4;
    const today = Math.floor(clock.total / 1440);
    a.due = (today + m.days) * 1440 + 7 * 60;
    a.budget = 100;
    a.mood = a.mood || 1;
    a.late = 0;
    // 1–2 things go wrong while it's built, at 7 AM (a second one at noon on a short job)
    const keys = Object.keys(INCIDENTS);
    const seed = (s.done.length * 7 + a.id.length * 3 + today) % keys.length;
    const n = m.days >= 3 ? 2 : 1;
    a.inc = [];
    for (let i = 0; i < n; i++) a.inc.push({ k: keys[(seed + i * 2) % keys.length], at: (today + 1 + (m.days >= 3 ? i : 0)) * 1440 + (i && m.days < 3 ? 12 * 60 : 7 * 60), sent: false, pick: null });
    persist();
    say(`就決定是「${m.opts[k].name}」了！市府開始施工，第 ${Math.floor(a.due / 1440) + 1} 天早上完工。施工中有狀況，高市長會傳訊息給你。`);
    civic.render?.();
  }
  // ---- 施工突發狀況 ----
  function sendIncident(i) {
    const a = S().active;
    const inc = a.inc[i];
    const I = INCIDENTS[inc.k];
    inc.sent = true;
    persist();
    play('ring');
    phone?.receive('gao', `【縫合計畫・${M[a.id].name}】${I.msg}`, I.opts.map((o, j) => ({ text: optLabel(I, o), act: () => { const t = resolve(i, j); return t ? { me: o[0], them: t } : null; } })));
    if (!phone) say(`高市長：「${I.msg}」（到城市建設的縫合計畫回覆）`);
  }
  function resolve(i, j, auto = false) {
    const a = S().active;
    const inc = a?.inc?.[i];
    if (!inc || inc.pick != null) return null;
    const I = INCIDENTS[inc.k];
    const [label, e, text] = I.opts[j];
    inc.pick = j;
    inc.auto = auto;
    let days = e.days || 0;
    let reply = text;
    if (e.gamble) {
      const rain = mulberry(clock.day * 31 + a.id.length)() < e.gamble;
      days += rain ? 1 : 0;
      reply = rain ? '結果下午真的下了一場大雨……鋪面要重做，晚一天完工。' : '賭贏了！雨下在隔壁區，工程照常。';
    }
    a.late = (a.late || 0) + days;
    a.due += days * 1440;
    a.budget = Math.max(0, Math.min(100, (a.budget ?? 100) + (e.budget || 0)));
    a.mood = Math.max(0, Math.min(3, (a.mood ?? 1) + (e.mood || 0)));
    persist();
    civic.render?.();
    if (auto) return `昨天沒等到你回覆，我先照保守的做法：「${label}」。${reply}`;
    return reply;
  }
  function finish() {
    const s = S();
    const a = s.active;
    const m = M[a.id];
    const before = rank();
    const budget = a.budget ?? 100;
    const mood = a.mood ?? 1;
    const bonus = Math.round(m.reward * 0.3 * (budget / 100));
    const paid = m.reward + bonus;
    s.done.push(a.id);
    if (mood >= 3) s.extra = (s.extra || 0) + 1;
    s.grade = s.grade || {};
    s.grade[a.id] = { mood, budget, late: a.late || 0, paid };
    s.active = null;
    persist();
    const after = rank();
    const late = a.late || 0;
    mail?.post({
      id: `stitchDone-${m.id}`, title: `縫合計畫完工：${m.name}`, from: '高市長', date: `第 ${clock.day} 天`,
      body: `林慢慢你好：\n\n「${m.name}」完工了！${m.done}\n\n這次的成績：\n🗓 工期：${late > 0 ? `晚了 ${late} 天` : late < 0 ? `提早 ${-late} 天` : '準時'}\n💰 預算：剩 ${budget}%，省下來的獎金 ${bonus} 條\n❤️ 民意：${stars(mood)}${mood >= 3 ? '（居民大力支持，升職多算一步！）' : ''}\n\n酬勞 ${m.reward} 條＋獎金 ${bonus} 條，一共 ${paid} 條，辛苦了。${after !== before ? `\n\n另外，從今天起你升為「${after.name}」，每天的津貼變成 ${after.pay} 條。` : ''}\n\n高市長`,
      gifts: [{ kind: 'fish', n: paid }],
    });
    say(`${m.name}完工了！高市長寄了酬勞來。`);
    if (m.id === 'mrt') {
      // the stations take the look that was proposed, and the 捷運局's letter opens the 🚇 捷運 tab
      civic.setMrtTheme?.(s.picked.mrt, true);
      mail?.post({
        id: 'mrtCommission', title: '捷運局委託書', from: '慢慢捷運局', date: `第 ${clock.day} 天`,
        body: `林慢慢幕僚你好：\n\n「捷運路網規劃」通過了，車站的樣子照你選的「${m.opts[s.picked.mrt]?.name || ''}」。\n\n從今天起，選單「城市建設」多了「🚇 捷運」分頁：\n・每一區有自己的車站預定地，那一區開放了就能捐建（一般站 500 條、轉乘站 800 條、台北車站分三期共 1500 條）。\n・同一條線上相鄰的兩站都蓋好，中間那一段隔天早上 7 點通車。\n・每蓋兩站就有一段能搭，不用等全部蓋完。\n\n整條線都在地下，地面上只看得到出入口。期待第一班車！`,
      });
      civic.render?.();
    }
  }

  // ---- every second ----
  let tick = 0;
  function update(dt) {
    tick -= dt;
    if (tick <= 0) {
      tick = 1;
      const s = S();
      if (!appointed()) offer();
      // (捷運路網規劃: 高市長 phones the evening its conditions are met, once)
      if (appointed() && !s.mrtCalled && !s.done.includes('mrt') && clock.hour >= 19 && !M.mrt.need(x)) { s.mrtCalled = clock.day; persist(); phone?.receive('gao', '小咪，有一件大事想拜託你：市府要蓋「慢慢捷運」了！選單「城市建設」的「📋 縫合計畫」裡多了「捷運路網規劃」，有空接一下。🚇'); say('高市長打電話來：市府要蓋捷運了！'); }
      const a = s.active;
      if (a && a.step === 4) {
        (a.inc || []).forEach((inc, i) => {
          if (!inc.sent && clock.total >= inc.at) sendIncident(i);
          else if (inc.sent && inc.pick == null && clock.total >= inc.at + 1440) {
            const t = resolve(i, 0, true);
            if (t) phone?.receive('gao', t);
          }
        });
        if (clock.total >= a.due && (a.inc || []).every((q) => q.pick != null)) finish();
      }
      drawMarks();
      drawBuilt();
    }
    for (const g of marks) { g.children[0].rotation.z += dt; if (g.children[3]) g.children[3].rotation.y += dt * 1.5; }
    updateMovers(dt);
  }

  return {
    update,
    get state() { return S(); },
    places: () => {
      const a = S().active;
      if (!a) return [];
      const sp = spotsOf(a.id);
      if (!sp) return [];
      if (a.step === 0) return sp.shots.filter((_, i) => !a.seen.includes(i)).map((p) => ({ name: `縫合調查：${p.name}`, x: p.x, z: p.z, kind: 'work', major: true }));
      if (a.step === 1) return sp.people.filter((_, i) => !a.talked.includes(i)).map((p, i) => ({ name: '縫合計畫：居民', x: p.x, z: p.z, kind: 'work', major: true }));
      if (a.step === 2) return [{ name: '縫合計畫：居民座談會', x: sp.meet.x, z: sp.meet.z, kind: 'work', major: true }];
      return [];
    },
    debug: { appoint, offer, sanchongReady, start, choose, finish, resolve, meeting, snap, spots: spotsOf, talk: (i) => talkTo(residents.find((r) => r.i === i)), corridor: getCorridor, stations: () => stations, lanes: () => lanes },
  };
}
