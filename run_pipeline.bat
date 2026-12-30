@echo off
chcp 65001 >nul
echo [1/2] 掃描素材、修正檔名並更新同臉縮圖與 assets-manifest.json...
python tools\sync_assets.py
if errorlevel 1 pause & exit /b 1

echo.
echo [2/2] 啟動手機視窗 (390x844) 自動截圖與熱區體檢...
python tools\visual_audit.py
echo.
echo 完成！截圖與報告已輸出至 audit_shots\ 資料夾。
pause
