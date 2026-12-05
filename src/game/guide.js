// 遊戲說明 (James 2026-12-05): a menu page like the update letter, short notes on how things work
// and the conditions you wouldn't guess, by topic. Keep the numbers in step with the code.
import { EASE } from './ui.js';

export const GUIDE = [
  { icon: '🐱', title: '基本・時間', items: [
    '1 遊戲分鐘＝現實 2 秒，一天約 48 分鐘；晚上 21:00～07:00 小咪睡覺時時間會加速。關掉遊戲時間就暫停。',
    '一個遊戲天是一旬，一個月 3 天、一年 36 天。第 1 天是星期一、3 月上旬。點上方狀態欄看確切日期和下一個節日。',
    '小咪有四項需求：飽足、精神、心情、乾淨。照顧她會加「親密度」，每升一級拉拉送兩包肉泥。',
    '沒有貓砂盆時，便便會在地上，要自己清。',
    '卡在牆裡或跑到房間外面：選單「卡點回歸」。',
  ] },
  { icon: '🍚', title: '肚子餓', items: [
    '飽足 30 以下：肚子咕嚕叫，跑步精神掉得比較快。',
    '10 以下：不能跑、走路變慢；打工薪水 8 折、好感度增加減半、心情慢慢下降，畫面邊緣變暗。',
    '0：小咪會餓扁。在家拉拉或高市長會餵她，在外面是路人餵；時間過 2 小時，扣 3 條小魚乾（沒有就扣心情）。',
    '保險：背包沒有食物時，家裡的碗永遠有一點免費乾乾（飽足 60 以下才吃得下，+15）。',
    '上課、上班、通勤、劇情都不會因為餓而失敗。',
  ] },
  { icon: '💼', title: '賺小魚乾', items: [
    '上班：平日 08:00～18:00 到東吳愛徒樓，一節班級輔導加兩位晤談。日薪 40＋星星＋晤談表現，一天約 45～60 條。校安突發事件處理得好另有 10～30 條。',
    '打工兼差：週末 08:00～20:00；平日晚上 19:00～21:00（每次 1 小時、薪水減半）。一天最多 2 次，約 1 分鐘的小遊戲，表現越好拿越多。',
    '幸運彩券：刮刮樂一張 5 條、一天 2 張；樂透一張 5 條、從 1～20 選 4 個號碼、一週 3 張，星期日 20:00 開獎。長期大約打平。',
    '回收抽獎：路上撿的落葉、瓶蓋、紙箱等交給高市長，每件 1～3 條，每一件有 1% 機率變 10 倍。',
    '貓咪股市：每天 09:00 跳價，新聞會讓一檔漲跌 4～7%；每 7 天配息 0.8～1.9%，每 28 天表現最好的兩檔配股。手續費 1%，持股上限 5000 條。',
    '當房東：沒住的房子可以租出去，日租約房價的 0.4%，每天 07:00 寄到信箱。偶爾房客報修，修繕費從房租扣。',
    '小魚乾只能自己賺：成就、好感度的獎勵多半是建材、食材或家具。',
  ] },
  { icon: '💕', title: '好感度・家人', items: [
    '拉拉、高市長各 10 顆心，累積門檻 40／110／210／340／500／700／940／1220／1580／2000。每人每天最多 +20。',
    '怎麼加：聊天 +2、送禮 +5（喜歡的）或 +2（各一天一次）、一起看電影 +6（拉拉）、照顧拉拉、回收抽獎 +2（市長）、幫忙洗碗 +1。',
    '每升一顆心會寄信附禮物；♥5 解鎖每天一次的撒嬌／市長散步；♥7 送專屬家具；♥10 每天 07:00 收到便當或木板。',
    '心願：每人大約每 2～3 天說一個（想吃的、想要的家具、想看電影、想去的地方），三天內完成好感 +10，不算每天上限。',
    '拉拉三餐：08:00、12:00、18:30 傳訊息點餐，不在家可以在手機上幫她叫外送（多 3 條）。吃小咪煮的飯算兩餐。',
    '高市長：平日吃晚餐，假日也吃午餐；兩小時沒人帶就自己泡麵。',
    '家人一餐沒吃：聊天送禮的好感減半；兩餐沒吃：不煮飯、不洗碗、不出心願、舒適度 -5；一整天沒吃：自己叫外送，錢從你這裡扣，好感 -10（不會掉心）。',
    '旅行：他們偶爾會出國幾天、國內一日遊或出門幾小時，回來帶紀念品（只能靠旅行拿到）。',
  ] },
  { icon: '🍳', title: '煮飯・碗盤', items: [
    '買瓦斯爐擺在家裡就能煮飯，材料是菜圃收成和釣到的魚；一鍋兩份，可以拿給拉拉或跟高市長一起吃。',
    '♥4 以上，家裡有瓦斯爐、流理台、冰箱：拉拉、高市長偶爾會自己煮晚餐（假日也煮午餐），小咪也分到一碗。',
    '在家吃飯會留下碗盤：一起吃的碗盤留在吃飯的地方，走過去「收碗盤」背到廚房就會放下。',
    '碗盤放到第三天開始扣舒適度，越久扣越多（最多 -40），還會有蒼蠅。',
    '洗碗要有流理台（水槽）或洗碗機。小咪自己洗約 5 分鐘；請拉拉洗大約 20 次才答應 1 次，市長 2～3 次答應 1 次。',
  ] },
  { icon: '🏠', title: '家・建設', items: [
    '舒適度＝家具分數＋家具種類 ×2＋主題套組＋地板牆面＋施工（門、窗、粉刷）。到 30／60／100／150／220 送建材。',
    '主題套組：和室、復古台味、歐式宮廷、貓咪遊樂場。同一間擺齊一整套，舒適度 +12～35。',
    '店裡的家具和庭院擺設都可以先「試擺」，滿意再買。',
    '護龍擴建要花小魚乾請工人，走到牆上畫粉筆門框的地方，或從「施工 → 擴建」看報價。第 N 天下單，工期幾天就是第 N＋幾天早上 07:00 完工；施工中可付加班費，每 10 條快 1 小時。',
    '慢慢房屋：透天買了就能住，空地要先請人蓋外殼。到新家門口可以請家人搬過去。',
    '小東西可以放在任何檯面上，中型的（電視、魚缸、花盆）只能放在櫃子上，貓用品只放地上。',
  ] },
  { icon: '🏗️', title: '城市建設', items: [
    '選單「城市建設」或走到路邊的告示牌。金門街一帶有 6 塊預定地：巷口路燈 80、街貓之家 100、公車亭 150、小公園遊具 200、社區菜園 250、空店面 350 條。',
    '每塊地有 3 種樣子可選，都有縮圖；走到預定地附近按「在現場看看」可以免費擺半透明的成品比較。',
    '開捐前先選這一區的街道風格（紅磚老街、綠蔭小鎮、現代簡約），第一次免費。之後換風格要付已完成建設總價的 20%（最少 20 條），30 天只能換一次。',
    '可以分次捐，捐滿才開工，第 N 天捐滿、工期 2 天就是第 N＋2 天早上 07:00 完工。同一區一次只蓋一塊，不能付加班費。',
    '蓋好之後：路燈晚上會亮、街貓之家每天看貓、公車亭叫車直接開到旁邊、遊具每天玩一次、菜園每天領種子或蔬果、空店面開一間新店（麵包、咖啡或甜點）。',
    '第一次蓋好高市長好感 +5。蓋好的也能改成別的樣子，付半價。',
  ] },
  { icon: '🗺️', title: '探索・釣魚', items: [
    '祕密景點 10 個：4 個巷弄花園（只有一個巷口進得去）、3 個老屋頂（踩木箱、冷氣機一階一階跳上去）、3 個河堤。第一次到給小魚乾和心情。',
    '街貓 10 隻、街狗 8 隻：身上有乾乾、罐罐或肉泥就能餵，一天一次，餵滿 3 天變朋友。朋友會帶你去還沒去過的祕密景點。',
    '每天街上會換一批隨機事件：流動小攤、街頭藝人（可以打賞）、失物（還給失主有謝禮）。走近時小咪會提醒。',
    '釣魚：在河堤景點欄杆邊按「釣魚」。浮標往下沉時 1.4 秒內按「拉！」，再在指標進綠區時按「收線！」。兩條溪有不同的魚，共 13 種；釣到垃圾可以拿去回收。',
    '油量：加滿可以在家和東吳來回約 7 趟，沒油只能慢慢滑。加油站在金門街和外雙溪。',
  ] },
  { icon: '🎉', title: '節日', items: [
    '年前大掃除（12 月下旬）：大門內側和拉拉一起打掃，會翻到油漆和木板。',
    '春節（1 月上旬）：早上 8 點後收到拉拉 66、高市長 88 條紅包，街上掛紅燈籠。',
    '端午節（5 月上旬）：和拉拉一起包粽子，得到 4 顆粽子。',
    '中秋節（8 月中旬）：埕上烤肉，傍晚後是烤肉賞月，得到月餅和柚子。',
    '每個節日一年只能做一次，當天拉拉會先傳訊息提醒。節日食物店裡買不到。',
  ] },
];

// the page itself: a letter-style card, one fold per topic
export function openGuide() {
  const scrim = document.createElement('div');
  scrim.className = 'ui-scrim side-scrim';
  const card = document.createElement('section');
  card.className = 'side-run guide-card';
  card.innerHTML = `<header><b>📘 遊戲說明</b><small>林慢慢營運團隊</small></header>
    <p class="guide-lead">各種機制和不容易發現的條件，點標題展開。</p>
    ${GUIDE.map((g, i) => `<details class="guide-sec"${i === 0 ? ' open' : ''}><summary><span>${g.icon}</span>${g.title}</summary><ul>${g.items.map((t) => `<li>${t}</li>`).join('')}</ul></details>`).join('')}
    <div class="side-foot"><span></span><button class="chip buy" data-x>知道了</button></div>`;
  document.body.append(scrim, card);
  scrim.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); close(); });
  card.addEventListener('pointerdown', (e) => e.stopPropagation());
  card.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(0.94)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 380, easing: EASE });
  // only one topic open at a time, and the opened one slides in
  card.querySelectorAll('details').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      card.querySelectorAll('details').forEach((o) => { if (o !== d) o.open = false; });
      d.querySelector('ul').animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      setTimeout(() => d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
    });
  });
  let closing = false;
  function close() {
    if (closing) return;
    closing = true;
    const a = card.animate([{ opacity: 1, transform: 'translate(-50%, -50%)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)' }], { duration: 220, easing: EASE });
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
    a.onfinish = () => { card.remove(); scrim.remove(); };
  }
  card.querySelector('[data-x]').onclick = close;
  return { close };
}
