# 回報問題 → Discord 轉送站

遊戲裡的「🐞 回報問題」和自動錯誤回報，除了存進 Firebase（`reports`），也會送到這個 Cloudflare Worker，
再由它貼到 Discord 頻道。Discord 的 webhook 網址只放在 Worker 的祕密變數裡，不會出現在遊戲程式碼中
（拿到 webhook 網址的人可以亂發訊息、甚至刪掉它）。

Cloudflare Workers 免費方案每天 10 萬次請求，不用綁信用卡。Firebase 的 Cloud Functions 要升級到 Blaze
（綁信用卡、用量計費）才能用，所以改用這個。

## 設定步驟（只要做一次）

1. **Discord**：頻道設定 → 整合 → Webhook → 新 Webhook → 複製 Webhook 網址。
2. **Cloudflare**：到 https://dash.cloudflare.com 註冊／登入 → Workers & Pages → Create → Worker，
   名稱取 `slowslow-report` → Deploy。
3. 按 **Edit code**，把 `relay/report-relay.js` 整份貼上取代原本內容 → Deploy。
4. 回到這個 Worker 的 **Settings → Variables and Secrets → Add**：類型選 **Secret**，
   名稱 `DISCORD_WEBHOOK`，值貼上第 1 步的網址 → Deploy。
5. 把 Worker 網址（`https://slowslow-report.<你的帳號>.workers.dev`）填進
   `src/game/cloud-config.js` 的 `REPORT_RELAY`，推上 main。

## 保護

- 只接受遊戲網站（`https://ja1291.github.io`）和本機開發（localhost）送來的請求。
- 每台裝置（IP）每 10 分鐘最多 5 筆玩家回報、8 筆自動錯誤；全部加起來每 10 分鐘最多 60 筆。
- 一筆最大 1.5 MB（截圖已在遊戲裡縮到最長邊 960 px 的 JPEG，通常 30–80 KB）。
- 改了 `report-relay.js` 之後，要再貼一次到 Cloudflare 才會生效。
