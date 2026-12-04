// 學生的感謝信 (James 2026-12-04): a long-term return on the counselling work. Every student the
// cat sat down with is remembered (what it was about, how it went, which game day). Ten to thirty
// game days on, some morning, a letter from one of them turns up in the mailbox: how they are
// doing now, a thank-you, and a little something. Only students who left feeling at least a bit
// better write; never more than one letter in five days. Random, so it stays a nice surprise.
//
// save.data.alumni = { list: [{ topic, who, day, good, crisis }], last: day of the last letter,
//                      checked: last game day looked at, n: letters sent so far }

// what each of them writes, by what the talk was about (counsel.js topics)
const LETTERS = {
  生涯迷惘: ['後來我去那間公司實習了', '老師，那天你沒有告訴我該選哪條路，只是陪我把害怕的事一件一件說出來。後來我去試了一直不敢投的實習，發現自己比想像中喜歡。還是會迷惘，但不再覺得只有我一個人不知道要去哪裡。謝謝你。'],
  室友衝突: ['我和室友和好了', '老師，我照你說的，先講自己的感覺，沒有一開口就指責她。結果她也憋了很久。我們現在會輪流倒垃圾，上禮拜還一起去吃宵夜。想跟你說一聲。'],
  分手之後: ['我現在睡得著了', '老師，那陣子我每天都覺得胸口有一塊石頭。你說難過不用趕時間，我一直記得。現在偶爾還是會想起來，但已經可以好好吃飯、好好睡覺了。謝謝你那時候聽我說。'],
  畢業焦慮: ['老師，我畢業了', '老師，我畢業了！工作是後來才找到的，沒有我當初以為的那麼可怕。面試前一晚我又做了你教的呼吸練習，真的有用。寄這封信是想告訴你，那個慌到睡不著的學生，現在過得還不錯。'],
  交不到朋友: ['我有一起吃飯的朋友了', '老師，還記得我說每天一個人吃飯嗎？後來我去了你說可以試試的社團，認識了兩個也很慢熟的人。我們三個現在固定星期三一起吃午餐。想讓你知道。'],
  家人不支持: ['爸媽來聽我的演出了', '老師，期末音樂會那天，我爸媽坐在第三排。他們還是會唸我，但那天我媽說「原來你這麼認真」。如果不是你陪我練習怎麼跟他們說，我大概還在賭氣。謝謝你。'],
  想不開: ['我想跟你說，我還在', '老師，那天謝謝你沒有離開，也謝謝你直接問我。後來我每兩週去看一次心理師，朋友也知道了，會拉我去吃飯。日子還是有好有壞，但我想讓你知道，我還在，而且慢慢好起來了。'],
  恐慌發作: ['我敢回圖書館了', '老師，那天在晤談室你陪我一口氣一口氣慢慢呼吸，我一直記得。後來去看了醫生，也學會發作前的徵兆。上禮拜我回圖書館念了一整個下午的書。謝謝你。'],
  被跟蹤: ['我現在可以安心回宿舍了', '老師，謝謝你那天陪我，也謝謝你沒有叫我自己想辦法。學校後來幫我換了宿舍，校安也處理了。現在晚上走回去不會一直回頭看了。想跟你說一聲平安。'],
  情緒崩潰: ['阿嬤的事，我好多了', '老師，那天我在系辦哭成那樣，謝謝你就坐在旁邊陪我。上個月我回去看了阿嬤種的桂花，哭了一下，但是是好的那種。我有好好吃飯，請不用擔心。'],
};
const FALLBACK = ['老師，謝謝你', '老師，那時候謝謝你願意聽我說。後來事情慢慢好起來了，想寫封信讓你知道。'];

export function createAlumni({ save, clock, mail, say }) {
  const A = () => {
    if (!save.data.alumni) save.data.alumni = { list: [], last: -99, checked: clock.day, n: 0 };
    return save.data.alumni;
  };
  // a talk just ended: `score` is 'good' | 'ok' | 'poor'
  function met(script, score, crisis = false) {
    if (score === 'poor') return;
    const a = A();
    // one pending letter per topic is enough
    if (a.list.some((s) => s.topic === script.topic)) return;
    a.list.push({ topic: script.topic, who: script.who, day: clock.day, good: score === 'good', crisis });
    save.update({ alumni: a });
  }
  function write(s) {
    const a = A();
    const [title, body] = LETTERS[s.topic] || FALLBACK;
    const gifts = [{ kind: 'fish', n: (s.good ? 30 : 20) + Math.floor(Math.random() * (s.good ? 31 : 11)) + (s.crisis ? 10 : 0) }];
    // now and then a card to hang on the wall (more often for someone the cat really helped)
    if (Math.random() < (s.good ? 0.35 : 0.15)) gifts.push({ kind: 'furniture', key: 'thanksCard', n: 1 });
    a.n = (a.n || 0) + 1;
    mail.post({ id: `alumni-${clock.day}-${a.n}`, title, from: `${s.who}（第 ${s.day} 天${s.crisis ? '的緊急晤談' : '來晤談'}）`, date: `第 ${clock.day} 天`, body, gifts });
    a.last = clock.day;
    say('信箱裡有一封手寫的信，是以前來晤談的學生寄的。');
  }
  // once each new game day: does anyone write today?
  function tick() {
    const a = A();
    if (a.checked === clock.day) return;
    a.checked = clock.day;
    // after 30 days the moment has passed
    a.list = a.list.filter((s) => clock.day - s.day <= 30);
    const due = a.list.filter((s) => clock.day - s.day >= 10);
    if (due.length && clock.day - a.last >= 5 && Math.random() < 0.3) {
      const s = due[Math.floor(Math.random() * due.length)];
      a.list = a.list.filter((x) => x !== s);
      write(s);
    }
    save.update({ alumni: a });
  }
  setInterval(tick, 5000);
  return { met, tick, get pending() { return A().list; }, debugWrite: (s) => write(s) };
}
