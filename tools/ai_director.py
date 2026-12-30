#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AI 遊戲總監管線（雙引擎＋多端點自動備援版）：
- propose 模式：抓熱門遊戲參考 + 抽 video/inbox/ 影格做視覺評估 + 產生提案 JSON & LINE 通知
  （優先 Gemini API，免費額度受限時自動切換 GitHub Models 多端點免費引擎）
- execute 模式：收到 /approve 後，自動跑 edge-tts 合成語音 + FFmpeg 優化循環影片 + 寫入 data/game-content.json
"""
import argparse
import asyncio
import base64
import json
import os
import re
import shutil
import subprocess
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INBOX_DIR = ROOT / "video" / "inbox"
VIDEO_DIR = ROOT / "video"
VOICE_DIR = ROOT / "audio" / "voice"
CONTENT_PATH = ROOT / "data" / "game-content.json"
PROPOSAL_DIR = ROOT / "data" / "proposals"

RSS_URL = "https://" + "gnn.gamer.com.tw/rss.xml"
LINE_PUSH_URL = "https://" + "api.line.me/v2/bot/message/push"
GH_MODEL_CANDIDATES = [
    ("https://" + "models.github.ai/inference/chat/completions", "openai/gpt-4o-mini"),
    ("https://" + "models.github.ai/inference/chat/completions", "openai/gpt-4.1-mini"),
    ("https://" + "models.inference.ai.azure.com/chat/completions", "gpt-4o-mini"),
]


def fetch_trending_games(limit: int = 8) -> list[str]:
    """抓取巴哈姆特手機遊戲熱門新聞／話題（RSS 穩定免爬蟲封鎖）"""
    items = []
    try:
        req = urllib.request.Request(RSS_URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            xml_data = resp.read()
        root = ET.fromstring(xml_data)
        for item in root.findall(".//item"):
            title = (item.findtext("title") or "").strip()
            if any(k in title for k in ("手遊", "RPG", "放置", "二次元", "少女", "抽卡", "聯動", "造型", "實裝")):
                items.append(title)
            if len(items) >= limit:
                break
    except Exception as e:
        items.append(f"(情報抓取略過: {e})")
    return items[:limit]


def extract_keyframe(video_path: Path, out_jpg: Path) -> bool:
    import cv2  # type: ignore
    cap = cv2.VideoCapture(str(video_path))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 30)
    cap.set(cv2.CAP_PROP_POS_FRAMES, min(total - 1, max(0, int(total * 0.2))))
    ok, frame = cap.read()
    cap.release()
    if ok and frame is not None:
        cv2.imwrite(str(out_jpg), frame)
        return True
    return False


def _parse_json_reply(raw: str) -> dict:
    raw = (raw or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.S)
    return json.loads(raw)


def call_github_models_director(sys_prompt: str, prompt_text: str, image_paths: list[Path]) -> dict:
    """使用 GitHub Actions 內建免費 GitHub Models（自動輪詢多端點與模型）"""
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if not token:
        raise RuntimeError("缺少 GITHUB_TOKEN，無法呼叫 GitHub Models")

    user_content: list[dict] = [{"type": "text", "text": f"使用者指令：{prompt_text}"}]
    for img in image_paths:
        b64 = base64.b64encode(img.read_bytes()).decode("ascii")
        user_content.append({
            "type": "image_url",
            "image_url": {"url": f"data:image/jpeg;base64,{b64}"}
        })

    errors = []
    for endpoint, model_name in GH_MODEL_CANDIDATES:
        payload = {
            "model": model_name,
            "stream": False,
            "temperature": 0.7,
            "max_tokens": 2000,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": user_content if image_paths else f"使用者指令：{prompt_text}"}
            ]
        }
        headers = {
            "Accept": "application/json",
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "RedValkyrie-AI-Director/1.0",
        }
        if "models.github.ai" in endpoint:
            headers["X-GitHub-Api-Version"] = "2022-11-28"

        req = urllib.request.Request(
            endpoint,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                status = getattr(resp, "status", 200)
                final_url = resp.geturl()
                raw_text = resp.read().decode("utf-8", errors="replace").strip()

            if not raw_text:
                errors.append(f"{model_name}@{endpoint} -> 空回應 (HTTP {status}, final={final_url})")
                continue

            data = json.loads(raw_text)
            content = data["choices"][0]["message"]["content"]
            print(f"✅ 已透過 GitHub Models 成功生成提案：{model_name}")
            return _parse_json_reply(content)
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")[:300]
            errors.append(f"{model_name}@{endpoint} -> HTTP {e.code}: {err_body}")
        except Exception as e:
            errors.append(f"{model_name}@{endpoint} -> {type(e).__name__}: {e}")

    raise RuntimeError("所有 GitHub Models 端點皆失敗：\n" + "\n".join(errors))


def call_gemini_director(prompt_text: str, image_paths: list[Path], trending: list[str]) -> dict:
    """優先呼叫 Gemini API，若免費層受限（403/429）自動切換至 GitHub Models 免費引擎"""
    sys_prompt = f"""你是商業二次元放置 RPG《緋紅女武神》的首席遊戲總監。
請根據使用者指令、當前最熱門手遊趨勢與附圖（若有），輸出嚴格 JSON 格式提案：
{{
  "summary_md": "給老闆看的精簡中文評估報告（含熱門遊戲借鏡點、畫面構圖評估、將自動執行的語音與動畫清單）",
  "hero_updates": {{
    "H編號或時裝ID": {{
      "name": "角色名",
      "voiceActor": "zh-TW-HsiaoChenNeural",
      "voicePitch": "+2Hz",
      "objectPositionY": 12,
      "touchZones": [
        {{"part": "head",  "b": [0.34, 0.02, 0.66, 0.20]}},
        {{"part": "chest", "b": [0.34, 0.20, 0.66, 0.36]}},
        {{"part": "hand",  "b": [0.18, 0.24, 0.35, 0.54]}},
        {{"part": "waist", "b": [0.34, 0.36, 0.66, 0.50]}},
        {{"part": "legs",  "b": [0.24, 0.50, 0.76, 0.96]}}
      ],
      "lines": {{
        "idle": "待機台詞",
        "head": ["摸頭台詞1", "摸頭台詞2"],
        "chest": ["胸口台詞1"],
        "hand": ["牽手台詞1"],
        "waist": ["腰部台詞1"],
        "legs": ["雙腿台詞1"]
      }}
    }}
  }},
  "story_additions": [
    {{
      "id": "CH_NEW_01",
      "title": "章節名稱",
      "heroId": "H10",
      "scenes": [{{"speaker": "緋紅龍女帝", "text": "劇情台詞"}}]
    }}
  ],
  "optimization_ideas": ["從熱門手遊借鏡的具體玩法/活動優化建議"]
}}
【近期熱門手遊趨勢參考】：
{chr(10).join('- ' + x for x in trending)}
"""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            from google import genai  # type: ignore
            from google.genai import types  # type: ignore

            client = genai.Client(api_key=api_key)
            contents = [sys_prompt, f"使用者指令：{prompt_text}"]
            for img in image_paths:
                contents.append(types.Part.from_bytes(data=img.read_bytes(), mime_type="image/jpeg"))

            resp = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=contents,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            return _parse_json_reply(resp.text)
        except Exception as e:
            print(f"⚠️ Gemini API 暫時無法使用（{e}），自動切換至 GitHub Models 免費引擎...")

    return call_github_models_director(sys_prompt, prompt_text, image_paths)


def push_line_message(text: str):
    token = os.environ.get("LINE_CHANNEL_TOKEN", "").strip()
    user_id = os.environ.get("LINE_USER_ID", "").strip()
    if not token or not user_id:
        return
    body = json.dumps({
        "to": user_id,
        "messages": [{"type": "text", "text": text[:4500]}]
    }).encode("utf-8")
    req = urllib.request.Request(
        LINE_PUSH_URL,
        data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
        method="POST",
    )
    try:
        urllib.request.urlopen(req, timeout=10)
    except Exception as e:
        print("LINE 推播失敗（略過）:", e)


async def synth_voice_mp3(text: str, out_path: Path, voice: str = "zh-TW-HsiaoChenNeural", pitch: str = "+0Hz"):
    import edge_tts  # type: ignore
    out_path.parent.mkdir(parents=True, exist_ok=True)
    comm = edge_tts.Communicate(text=text, voice=voice, pitch=pitch)
    await comm.save(str(out_path))


def process_inbox_videos() -> list[str]:
    """將 inbox 影片轉成 LINE/手機最佳相容格式（H.264 + faststart）並移入 video/"""
    moved = []
    if not INBOX_DIR.exists():
        return moved
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    for p in sorted(INBOX_DIR.glob("*.mp4")):
        clean_name = re.sub(r"\s+", "", p.name)
        target = VIDEO_DIR / clean_name
        if shutil.which("ffmpeg"):
            cmd = [
                "ffmpeg", "-y", "-i", str(p),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                "-an", "-crf", "24", str(target)
            ]
            res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if res.returncode == 0 and target.exists():
                p.unlink()
                moved.append(clean_name)
                continue
        shutil.move(str(p), str(target))
        moved.append(clean_name)
    return moved


def run_propose(prompt_text: str, proposal_id: str):
    PROPOSAL_DIR.mkdir(parents=True, exist_ok=True)
    trending = fetch_trending_games()
    frames = []
    if INBOX_DIR.exists():
        for v in sorted(INBOX_DIR.glob("*.mp4")):
            jpg = PROPOSAL_DIR / f"{proposal_id}_{v.stem}.jpg"
            if extract_keyframe(v, jpg):
                frames.append(jpg)

    plan = call_gemini_director(prompt_text or "分析 inbox 新影片並規劃熱區、台詞、語音與優化建議", frames, trending)
    plan["proposal_id"] = proposal_id
    plan["trending"] = trending

    out_file = PROPOSAL_DIR / f"{proposal_id}.json"
    out_file.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")

    md = (
        f"🎮 **AI 遊戲總監提案 #{proposal_id}**\n\n"
        f"{plan.get('summary_md', '')}\n\n"
        f"👉 確認無誤請在 GitHub Issue 回覆 **`/approve`**，系統將自動合成語音、處理動畫並發布上架。"
    )
    (PROPOSAL_DIR / f"{proposal_id}.md").write_text(md, encoding="utf-8")
    push_line_message(md)
    print(f"✅ 提案已生成：{out_file}")


def run_execute(proposal_id: str):
    prop_file = PROPOSAL_DIR / f"{proposal_id}.json"
    if not prop_file.exists():
        raise SystemExit(f"❌ 找不到提案檔：{prop_file}")
    plan = json.loads(prop_file.read_text(encoding="utf-8"))

    # 1. 合併寫入 data/game-content.json（方便日後自行增刪）
    CONTENT_PATH.parent.mkdir(parents=True, exist_ok=True)
    content = json.loads(CONTENT_PATH.read_text(encoding="utf-8")) if CONTENT_PATH.exists() else {"heroes": {}, "stories": []}
    for hid, cfg in (plan.get("hero_updates") or {}).items():
        content["heroes"][hid] = cfg
    existing_story_ids = {s.get("id") for s in content["stories"]}
    for st in (plan.get("story_additions") or []):
        if st.get("id") not in existing_story_ids:
            content["stories"].append(st)
    CONTENT_PATH.write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding="utf-8")

    # 2. 自動批次合成語音 MP3
    voice_tasks = []
    for hid, cfg in (plan.get("hero_updates") or {}).items():
        va = cfg.get("voiceActor", "zh-TW-HsiaoChenNeural")
        pitch = cfg.get("voicePitch", "+0Hz")
        lines = cfg.get("lines") or {}
        if lines.get("idle"):
            voice_tasks.append((lines["idle"], VOICE_DIR / f"{hid}_idle.mp3", va, pitch))
        for part, arr in lines.items():
            if part == "idle" or not isinstance(arr, list):
                continue
            for idx, line in enumerate(arr, start=1):
                voice_tasks.append((line, VOICE_DIR / f"{hid}_{part}_{idx}.mp3", va, pitch))

    async def _run_all_tts():
        for txt, path, va, pitch in voice_tasks:
            await synth_voice_mp3(txt, path, va, pitch)

    if voice_tasks:
        asyncio.run(_run_all_tts())

    # 3. 轉碼並移入 video/
    moved = process_inbox_videos()

    push_line_message(
        f"✅ 提案 #{proposal_id} 已執行完畢！\n"
        f"🎙️ 已自動生成語音：{len(voice_tasks)} 軌\n"
        f"🎬 已自動轉碼上架動畫：{', '.join(moved) or '無新影片'}\n"
        f"📱 正在執行視覺體檢與線上部署，約 1 分鐘後即可在 LINE 驗收。"
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["propose", "execute"], required=True)
    ap.add_argument("--id", required=True)
    ap.add_argument("--prompt", default="")
    args = ap.parse_args()
    if args.mode == "propose":
        run_propose(args.prompt, args.id)
    else:
        run_execute(args.id)
