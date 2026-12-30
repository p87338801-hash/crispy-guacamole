#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自動掃描 video/、skins/、bg/、audio/：
1. 自動清理異常檔名（移除空白、h編號轉大寫 H、副檔名轉小寫）
2. 自動從每個角色的主循環影片擷取第 0.3 秒畫面 -> thumbs/{id}.webp（確保卡面與影片同臉）
3. 自動清除已刪除影片所遺留的孤兒縮圖
4. 自動產生 assets-manifest.json（含版本號、影片、縮圖、時裝、背景、全檔案白名單）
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
BG_DIR = ROOT / "bg"
AUDIO_DIR = ROOT / "audio"
MANIFEST_PATH = ROOT / "assets-manifest.json"

VIDEO_RE = re.compile(r"^([A-Za-z0-9]+(?:_[A-Za-z0-9]+)?)_(dance|idle|lobby|heart|shy)\.mp4$")
IMG_EXTS = (".jpg", ".jpeg", ".png", ".webp")
MEDIA_EXTS = IMG_EXTS + (".mp4", ".webm", ".mp3", ".ogg", ".wav", ".m4a")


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
    if thumb_path.exists() and thumb_path.stat().st_mtime >= video_path.stat().st_mtime:
        return True
    THUMB_DIR.mkdir(parents=True, exist_ok=True)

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
            h, w = frame.shape[:2]
            if w > 480:
                nh = int(h * (480 / w))
                frame = cv2.resize(frame, (480, nh), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(thumb_path), frame, [int(cv2.IMWRITE_WEBP_QUALITY), 85])
            return thumb_path.exists()
    except Exception:
        pass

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
    fixed_s = sanitize_filenames(SKIN_DIR, IMG_EXTS)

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
            base_rel = kinds.get("dance") or kinds.get("lobby") or kinds.get("idle")
            if base_rel:
                thumb_file = THUMB_DIR / f"{key}.webp"
                if extract_thumb(ROOT / base_rel, thumb_file):
                    thumbs[key] = f"thumbs/{key}.webp"

    if THUMB_DIR.exists():
        for tf in THUMB_DIR.glob("*.webp"):
            if tf.stem not in thumbs:
                tf.unlink()

    skins = {}
    if SKIN_DIR.exists():
        for p in sorted(SKIN_DIR.iterdir()):
            if p.is_file() and p.suffix.lower() in IMG_EXTS:
                skins[p.stem] = f"skins/{p.name}"

    bg_by_key = {}
    bg_lobby_pool = []
    if BG_DIR.exists():
        for p in sorted(BG_DIR.iterdir()):
            if not p.is_file() or p.suffix.lower() not in (IMG_EXTS + (".mp4",)):
                continue
            rel = f"bg/{p.name}"
            if p.stem == "lobby" or re.match(r"^lobby_\d+$", p.stem):
                bg_lobby_pool.append(rel)
            else:
                bg_by_key.setdefault(p.stem, rel)

    all_files = []
    for folder in (VIDEO_DIR, SKIN_DIR, THUMB_DIR, BG_DIR, AUDIO_DIR):
        if not folder.exists():
            continue
        for p in sorted(folder.rglob("*")):
            if "inbox" in p.parts:
                continue
            if p.is_file() and p.suffix.lower() in MEDIA_EXTS:
                all_files.append(p.relative_to(ROOT).as_posix())

    manifest = {
        "ver": ver,
        "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        "videos": videos,
        "thumbs": thumbs,
        "skins": skins,
        "bg": {
            "byKey": bg_by_key,
            "lobbyPool": bg_lobby_pool
        },
        "files": all_files
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"✅ 已產生 assets-manifest.json（版本 {ver}｜共收錄 {len(all_files)} 個媒體檔）")
    if fixed_v or fixed_s:
        print("🔧 已自動修正檔名：", ", ".join(fixed_v + fixed_s))
    print(f"🎬 偵測到 {len(videos)} 組角色/時裝動畫：{', '.join(sorted(videos.keys()))}")
    print(f"🖼️ 已同步 {len(thumbs)} 張同臉縮圖至 thumbs/")
    for w in warnings:
        print(w)


if __name__ == "__main__":
    main()
