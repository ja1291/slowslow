# slowslow｜林慢慢

一隻銀灰虎斑貓「林慢慢」的一生，溫馨向的網頁探索小遊戲。畫面走 3D 低多邊形加像素濾鏡。

線上版：https://ja1291.github.io/slowslow/

目前進度：主角 3D 檢視頁（可轉動、切換像素濾鏡、調像素大小、開關外框、對照設定稿）。

## 本機開發

```bash
npm install
npm run dev
```

## 結構

- `src/cat.js`：林慢慢的 3D 模型與待機動畫
- `src/textures.js`：虎斑花紋貼圖
- `src/palette.js`：調色盤
- `public/art/`：像素設定稿與六視圖
- `tools/sprites/`：產生設定稿的 Python 腳本
- `docs/DESIGN.md`：設計方向
