#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自動掃描 video/ 與 skins/：
1. 檢查並自動清理異常檔名（移除空白、副檔名轉小寫）
2. 自動從每個角色的主循環影片擷取第 0.3 秒畫面 -> thumbs/{id}.webp（確保卡面與影片同臉）
3. 自動產生帶時間戳版本號的 assets-manifest.json，徹底破除 LINE 快取
"""
import json
import re
import shutil
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO_DIR = ROOT / "video"
SKIN_DIR = ROOT / "skins"
THUMB_DIR = ROOT / "thumbs"
MANIFEST_PATH = ROOT / "assets-manifest.json"

VIDEO_RE = re.compile(r"^([A-Za-z0-9]+(?:_[A-Za-z0-9]+)?)_(dance|idle|heart|shy)\.mp4$")


def sanitize_filenames(folder: Path, allowed_exts: tuple):
    if not folder.exists():
        return []
    renamed = []
    for p in sorted(folder.iterdir()):
        if not p.is_file():
            continue
        ext_low = p.suffix.lower()
        if ext_low not in allowed_exts:
            continue
        # 移除檔名多餘空白、修正 h10 -> H10、副檔名小寫
        stem = re.sub(r"\s+", "", p.stem)
        stem = re.sub(r"^h(\d+)", lambda m: f"H{m.group(1)}", stem)
        new_name = f"{stem}{ext_low}"
        if new_name != p.name:
            target = p.with_name(new_name)
            if not target.exists():
                p.rename(target)
                renamed.append(f"{p.name} -> {new_name}")
    return renamed


def extract_thumb(video_path: Path, thumb_path: Path) -> bool:
    """優先用 OpenCV 擷取第 0.3 秒影格，無 OpenCV 則自動降級呼叫 ffmpeg。"""
    if thumb_path.exists() and thumb_path.stat().st_mtime >= video_path.stat().st_mtime:
        return True
    THUMB_DIR.mkdir(parents=True, exist_ok=True)

    # 方法 1：OpenCV
    try:
        import cv2  # type: ignore
        cap = cv2.VideoCapture(str(video_path))
        fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fps * 0.3))
        ok, frame = cap.read()
        if not ok:
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            ok, frame = cap.read()
        cap.release()
        if ok and frame is not None:
            # 壓縮寬度至 480px，兼顧清晰與手機載入速度
            h, w = frame.shape[:2]
            if w > 480:
                nh = int(h * (480 / w))
                frame = cv2.resize(frame, (480, nh), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(thumb_path), frame, [int(cv2.IMWRITE_WEBP_QUALITY), 85])
            return thumb_path.exists()
    except Exception:
        pass

    # 方法 2：ffmpeg
    if shutil.which("ffmpeg"):
        cmd = [
            "ffmpeg", "-y", "-ss", "0.3", "-i", str(video_path),
            "-vframes", "1", "-vf", "scale=480:-1", "-q:v", "80", str(thumb_path)
        ]
        res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return res.returncode == 0 and thumb_path.exists()

    return False


def main():
    ver = f"v{int(time.time())}"
    fixed_v = sanitize_filenames(VIDEO_DIR, (".mp4", ".webm"))
    fixed_s = sanitize_filenames(SKIN_DIR, (".jpg", ".jpeg", ".png", ".webp"))

    videos = {}
    thumbs = {}
    warnings = []

    if VIDEO_DIR.exists():
        for p in sorted(VIDEO_DIR.glob("*.mp4")):
            m = VIDEO_RE.match(p.name)
            if not m:
                warnings.append(f"⚠️ 未識別影片檔名（需為 H編號_dance.mp4 或 _idle.mp4）：{p.name}")
                continue
            key, kind = m.group(1), m.group(2)
            videos.setdefault(key, {})[kind] = f"video/{p.name}"

        for key, kinds in videos.items():
            base_rel = kinds.get("dance") or kinds.get("idle")
            if base_rel:
                thumb_file = THUMB_DIR / f"{key}.webp"
                if extract_thumb(ROOT / base_rel, thumb_file):
                    thumbs[key] = f"thumbs/{key}.webp"

    skins = {}
    if SKIN_DIR.exists():
        for p in sorted(SKIN_DIR.iterdir()):
            if p.is_file() and p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
                skins[p.stem] = f"skins/{p.name}"

    manifest = {
        "ver": ver,
        "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        "videos": videos,
        "thumbs": thumbs,
        "skins": skins
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"✅ 已產生 assets-manifest.json（版本 {ver}）")
    if fixed_v or fixed_s:
        print("🔧 已自動修正檔名：", ", ".join(fixed_v + fixed_s))
    print(f"🎬 偵測到 {len(videos)} 組角色/時裝動畫：{', '.join(sorted(videos.keys()))}")
    print(f"🖼️ 已同步 {len(thumbs)} 張同臉縮圖至 thumbs/")
    for w in warnings:
        print(w)


if __name__ == "__main__":
    main()
