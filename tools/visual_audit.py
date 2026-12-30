#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自動化視覺體檢與反思腳本（需先安裝：pip install playwright && playwright install chromium）
1. 自動啟動本機靜態伺服器（不需手動開 live server）
2. 以手機比例 390x844 開啟 ?dev=1&debug=1（免 LINE 登入、不碰線上存檔）
3. 自動記錄 JS 錯誤、404 資源、影片是否成功解碼播放
4. 產出每支角色的「滿屏潔淨截圖」與「紅框熱區對齊截圖」至 audit_shots/
"""
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "audit_shots"
MANIFEST_PATH = ROOT / "assets-manifest.json"
PORT = 8765


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    th = threading.Thread(target=httpd.serve_forever, daemon=True)
    th.start()
    return httpd


def main():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("❌ 請先安裝 Playwright：\n   pip install playwright\n   playwright install chromium")
        return

    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}
    video_keys = sorted((manifest.get("videos") or {}).keys()) or ["H10", "H10_jk", "H10_swim"]

    httpd = start_server()
    js_errors = []
    failed_404 = []
    hero_reports = []

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True
            )
            page = context.new_page()
            page.on("pageerror", lambda err: js_errors.append(str(err)))
            page.on("console", lambda m: js_errors.append(m.text) if m.type == "error" else None)
            page.on("response", lambda r: failed_404.append(f"{r.status} {r.url}")
                    if r.status >= 400 and f"127.0.0.1:{PORT}" in r.url else None)

            page.goto(f"http://127.0.0.1:{PORT}/index.html?dev=1&debug=1", wait_until="domcontentloaded")
            page.wait_for_function("() => window.G && window.G.ready === true", timeout=15000)
            page.wait_for_timeout(1200)
            page.screenshot(path=str(SHOT_DIR / "00_main_stage.png"))

            for key in video_keys:
                if "_" in key:
                    hid, sid = key.split("_", 1)[0], key
                else:
                    hid, sid = key, ""

                page.evaluate(
                    """([hid, sid]) => {
                        if (window.G && window.G.data) {
                            window.G.data.heroes[hid] = Math.max(1, window.G.data.heroes[hid] || 1);
                            if (sid) {
                                window.G.data.skins[sid] = true;
                                window.G.data.equippedSkins[hid] = sid;
                            } else {
                                window.G.data.equippedSkins[hid] = '';
                            }
                        }
                        if (typeof openInteractModal === 'function') openInteractModal(hid);
                    }""",
                    [hid, sid]
                )
                page.wait_for_timeout(1600)

                info = page.evaluate("""() => {
                    const v = document.getElementById('intVideoA');
                    const st = document.getElementById('intStage');
                    const sr = st ? st.getBoundingClientRect() : { width: 0, height: 0 };
                    return {
                        src: v ? (v.getAttribute('data-src') || '') : '',
                        readyState: v ? v.readyState : 0,
                        videoWidth: v ? v.videoWidth : 0,
                        videoHeight: v ? v.videoHeight : 0,
                        active: !!(v && v.classList.contains('active')),
                        stageW: Math.round(sr.width),
                        stageH: Math.round(sr.height),
                        hasVideo: !!(window.INT && window.INT.hasVideo)
                    };
                }""")

                # 1) 拍含紅框熱區對齊圖（給 AI 檢查頭/胸/手/腿座標）
                debug_shot = f"interact_{key}_zones.png"
                page.screenshot(path=str(SHOT_DIR / debug_shot))

                # 2) 暫關紅框並切純享模式拍潔淨圖（給 AI 檢查是否切頭）
                page.evaluate("() => { window.DEV_DEBUG_ZONES = false; if (typeof toggleIntUiHide === 'function') toggleIntUiHide(true); }")
                page.wait_for_timeout(250)
                clean_shot = f"interact_{key}_clean.png"
                page.screenshot(path=str(SHOT_DIR / clean_shot))
                page.evaluate("() => { window.DEV_DEBUG_ZONES = true; if (typeof toggleIntUiHide === 'function') toggleIntUiHide(false); }")

                hero_reports.append({
                    "key": key,
                    "video_playing": info["active"] and info["videoWidth"] > 0,
                    "video_size": f"{info['videoWidth']}x{info['videoHeight']}",
                    "stage_size": f"{info['stageW']}x{info['stageH']}",
                    "src": info["src"],
                    "zones_shot": f"audit_shots/{debug_shot}",
                    "clean_shot": f"audit_shots/{clean_shot}"
                })

            browser.close()
    finally:
        httpd.shutdown()

    report = {
        "pass": len(js_errors) == 0 and len(failed_404) == 0 and all(h["video_playing"] for h in hero_reports),
        "js_errors": js_errors,
        "failed_local_404": failed_404,
        "heroes": hero_reports
    }
    (SHOT_DIR / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n================ 視覺與系統體檢報告 ================")
    print("總狀態：", "✅ 全部通過" if report["pass"] else "⚠️ 發現需修正項目")
    print(f"JS 錯誤數：{len(js_errors)}｜本機 404 數：{len(failed_404)}")
    for h in hero_reports:
        flag = "✅" if h["video_playing"] else "❌"
        print(f"  {flag} {h['key']:10s} | 影片:{h['video_size']:9s} | 舞台:{h['stage_size']} | {h['zones_shot']}")
    if js_errors:
        print("JS 錯誤明細：", js_errors[:5])
    if failed_404:
        print("404 明細：", failed_404[:5])


if __name__ == "__main__":
    main()
