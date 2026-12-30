# 緋紅女武神 RPG — 自動開發與視覺反思規則

## 1. 不可違反的技術紅線
- 不可破壞既有核心函式與全域變數：`G`, `INT`, `HEROES`, `SKINS`, `TOUCH_ZONES`, `callApi`, `openModal`, `openInteractModal`。
- 不可使用 `window.onload = ...` 覆蓋主啟動流程，一律使用 `window.addEventListener('load', ...)`。
- 互動室（`#interactModal`）必須維持真滿屏（`100dvh`）、影片對齊臉部優先（`object-position: 50% 12%`）、切換角色或關閉彈窗時必須釋放 `<video>` 解碼器。
- 非管理員載入後必須徹底移除所有 GM 與體檢節點，不得露出 GM 入口。
- 所有新上傳影片統一透過 `tools/sync_assets.py` 產生的 `assets-manifest.json` 載入並帶版本號 `?v=...`，禁止硬寫死舊快取路徑。

## 2. 每次修改程式碼後的自我反思 SOP（強制執行）
1. 修改完程式碼或新增影片後，執行 `python tools/sync_assets.py` 更新素材清單與同臉縮圖。
2. 執行 `python tools/visual_audit.py`，以手機直式視窗（390x844）跑 `?dev=1&debug=1` 並產出 `audit_shots/report.json` 與截圖。
3. 檢視 `report.json`：
   - `js_errors` 與 `failed_local_404` 必須為 0。
   - 每個有影片的角色 `video_playing` 必須為 `true` 且 `video_width > 0`。
4. 檢視 `audit_shots/*.png` 進行視覺反思：
   - 人物頭部與五官是否被頂部裁切？若被切，微調該角色 CSS `object-position` 的 Y 值。
   - 除錯紅框（`head` / `chest` / `hand` / `waist` / `legs` / `wing`）是否精準覆蓋對應部位？若偏移，直接修正 `TOUCH_ZONES[id]` 座標後重跑體檢，直到全部對齊。
   - 字幕與底部頭像列是否遮擋角色臉部？
5. 全部通過後才回報完成。
