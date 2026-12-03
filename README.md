# slowslow｜林慢慢

一隻銀灰虎斑貓「林慢慢」的一生，溫馨向的網頁探索小遊戲。畫面走 3D 低多邊形加像素濾鏡。

線上版：https://ja1291.github.io/slowslow/

目前進度：主角 3D 檢視頁，可以轉動、切換七種動作和九種心情、開關像素濾鏡、調像素大小。

## 本機開發

```bash
npm install
npm run dev
```

## 結構

- `src/cat.js`：頭、臉、心情系統
- `src/rig.js`：身體骨架、腿部 IK、尾巴、動作
- `src/eyes.js`：手繪眼睛貼片
- `src/parts.js`：共用的材質與外框工具
- `src/textures.js`：虎斑花紋貼圖
- `src/palette.js`：調色盤
- `archive/`：舊的 2D 設定稿與腳本，不再更新
- `docs/DESIGN.md`：設計方向
