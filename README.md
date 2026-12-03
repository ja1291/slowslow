# slowslow｜林慢慢

一隻銀灰虎斑貓「林慢慢」的一生，溫馨向的網頁探索小遊戲。畫面走 3D 低多邊形加像素濾鏡。

- 遊戲原型：https://ja1291.github.io/slowslow/
- 角色檢視：https://ja1291.github.io/slowslow/viewer.html

目前進度：可操控原型 v0.1。從家裡出發走到門外街道，能跳上家具、和物件互動，頭上會冒內心 OS。角色檢視頁可以切換七種動作和九種心情。

## 本機開發

```bash
npm install
npm run dev
```

## 結構

- `src/game/`：遊戲原型（操控、碰撞、鏡頭、場景、互動、OS）
- `src/cat.js`：頭、臉、心情系統
- `src/rig.js`：身體骨架、腿部 IK、尾巴、動作
- `src/eyes.js`：手繪眼睛貼片
- `src/parts.js`：共用的材質與外框工具
- `src/textures.js`：虎斑花紋貼圖
- `src/palette.js`：調色盤
- `archive/`：舊的 2D 設定稿與腳本，不再更新
- `docs/DESIGN.md`：設計方向與技術
- `docs/STORY.md`：故事線與玩法（擬人貓咪生活遊戲）

## 地圖資料

地圖資料 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 貢獻者，以 ODbL 授權；路線由 OSRM 計算。`src/data/map.json` 由 `tools/fetch-osm.mjs` 在 GitHub Actions 產生。
