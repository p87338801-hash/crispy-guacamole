import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CACHE_FILE = 'tools/.url_cache.json';
const LIST_FILE = 'tools/url_assets.json';
const ALLOWED_PREFIXES = ['bg/', 'cg/', 'skins/', 'sprites/', 'video/', 'assets_raw/', 'audio/'];

function loadJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function normalizeUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  // Google Drive 分享連結自動轉直連下載
  const g1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (g1) return `https://drive.google.com/uc?export=download&id=${g1[1]}`;
  const g2 = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (g2) return `https://drive.google.com/uc?export=download&id=${g2[1]}`;
  // Dropbox 自動轉強制下載
  if (url.includes('dropbox.com') && url.includes('dl=0')) {
    return url.replace('dl=0', 'dl=1');
  }
  return url;
}

function validateSavePath(saveAs) {
  const clean = String(saveAs || '').trim().replace(/^\/+/, '').replace(/\\/g, '/');
  if (!clean || clean.includes('..')) {
    throw new Error(`不合法的存檔路徑：${saveAs}`);
  }
  if (!ALLOWED_PREFIXES.some(p => clean.startsWith(p))) {
    throw new Error(`路徑必須以 ${ALLOWED_PREFIXES.join(' / ')} 開頭：${clean}`);
  }
  return clean;
}

function checkMagicBytes(buf, ext) {
  if (!buf || buf.length < 16) return '檔案過小或為空';
  const headTxt = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  if (headTxt.startsWith('<!doctype') || headTxt.startsWith('<html')) {
    return '抓到的是 HTML 網頁而非素材檔（請確認連結為直連，或 Google Drive 已設為「知道連結的任何人」）';
  }
  const isPng  = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
  const isJpg  = buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
  const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  const isGif  = buf.subarray(0, 4).toString('ascii') === 'GIF8';
  const isMp4  = buf.subarray(0, 24).toString('ascii').includes('ftyp');
  const isMp3  = buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0);

  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
    return (isPng || isJpg || isWebp || isGif) ? '' : '圖片檔頭驗證失敗，非有效圖片格式';
  }
  if (ext === '.mp4') return isMp4 ? '' : '影片檔頭驗證失敗，非有效 MP4 格式';
  if (ext === '.mp3') return isMp3 ? '' : '音檔驗證失敗，非有效 MP3 格式';
  return '';
}

function hasFfmpeg() {
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; }
}

async function fetchOne(task, cache, dryRun, forceAll) {
  const saveAs = validateSavePath(task.save_as);
  const url = normalizeUrl(task.url);
  if (!/^https?:\/\//i.test(url)) throw new Error(`無效網址：${task.url}`);

  const force = !!(forceAll || task.force);
  if (!force && cache[saveAs] === url && fs.existsSync(saveAs)) {
    console.log(`[SKIP] 網址與檔案未變動：${saveAs}`);
    return 'skipped';
  }
  if (dryRun) {
    console.log(`[DRY] 預計抓取 ${url} -> ${saveAs}`);
    return 'dry';
  }

  console.log(`[FETCH] 正在下載 -> ${saveAs}`);
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(60000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ValkyrieAssetBot/1.0)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);

  const buf = Buffer.from(await res.arrayBuffer());
  const ext = path.extname(saveAs).toLowerCase();
  const errMsg = checkMagicBytes(buf, ext);
  if (errMsg) throw new Error(errMsg);

  fs.mkdirSync(path.dirname(saveAs), { recursive: true });
  const tmpRaw = `${saveAs}.tmp_raw`;
  fs.writeFileSync(tmpRaw, buf);

  // 若直接存進 video/*.mp4，自動以 FFmpeg 壓縮成 720p 手機相容規格
  if (saveAs.startsWith('video/') && ext === '.mp4' && hasFfmpeg()) {
    const tmpEnc = `${saveAs}.tmp_enc.mp4`;
    try {
      execFileSync('ffmpeg', [
        '-y', '-i', tmpRaw,
        '-vf', "scale='min(720,iw)':-2",
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an',
        tmpEnc
      ], { stdio: 'pipe' });
      fs.unlinkSync(tmpRaw);
      fs.renameSync(tmpEnc, saveAs);
      console.log(`[OK] 下載並規格化影片完成：${saveAs}`);
    } catch (e) {
      if (fs.existsSync(tmpEnc)) fs.unlinkSync(tmpEnc);
      if (fs.existsSync(tmpRaw)) fs.unlinkSync(tmpRaw);
      throw new Error(`FFmpeg 轉檔失敗：${e.message}`);
    }
  } else {
    fs.renameSync(tmpRaw, saveAs);
    console.log(`[OK] 已儲存：${saveAs} (${(buf.length / 1024).toFixed(1)} KB)`);
  }

  cache[saveAs] = url;
  return 'saved';
}

async function main() {
  const dryRun = process.env.DRY_RUN === 'true';
  const forceAll = process.env.FORCE_REGEN === 'true';
  const singleUrl = (process.env.FETCH_URL || '').trim();
  const singlePath = (process.env.FETCH_SAVE_AS || '').trim();

  const tasks = [];
  if (fs.existsSync(LIST_FILE)) {
    const list = loadJson(LIST_FILE, []);
    if (Array.isArray(list)) {
      list.forEach(item => {
        if (item && item.url && item.save_as && !String(item.url).startsWith('REPLACE_')) {
          tasks.push(item);
        }
      });
    }
  }
  if (singleUrl && singlePath) {
    tasks.push({ url: singleUrl, save_as: singlePath, force: true });
  } else if (singleUrl || singlePath) {
    throw new Error('單筆抓取時，fetch_url 與 fetch_save_as 必須同時填寫！');
  }

  if (tasks.length === 0) {
    console.log('ℹ️ 本次無待抓取的網址素材，跳過此步驟。');
    return;
  }

  const cache = loadJson(CACHE_FILE, {});
  let saved = 0, skipped = 0, failed = 0;

  for (const t of tasks) {
    try {
      const r = await fetchOne(t, cache, dryRun, forceAll);
      if (r === 'saved') saved++;
      else if (r === 'skipped') skipped++;
    } catch (e) {
      failed++;
      console.error(`❌ 抓取失敗 (${t.save_as}): ${e.message}`);
    }
  }

  if (!dryRun && saved > 0) {
    fs.mkdirSync('tools', { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n');
  }

  const summary = `\n### 🌐 網址素材自動抓取結果\n- ✅ 成功寫入：${saved}｜⏭️ 快取跳過：${skipped}｜❌ 失敗：${failed}\n`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
  if (failed > 0) process.exitCode = 1;
}

main().catch(err => {
  console.error('❌ 網址抓取程序錯誤:', err.message);
  process.exit(1);
});