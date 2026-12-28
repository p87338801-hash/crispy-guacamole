// tools/pipeline.mjs — V7.0 雲端自動化影音流水線（防重複扣點 ＋ 原子寫入 ＋ 音量正規化 ＋ 影片壓縮 ＋ 健檢）
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const MANIFEST_PATH = path.resolve('tools/manifest.json');
const CACHE_PATH = path.resolve('tools/.asset_cache.json');

const CFG = {
  apiKey: (process.env.FISH_API_KEY || '').trim(),
  model: (process.env.FISH_MODEL || 's3-pro-free').trim(),
  priority: (process.env.ONLY_PRIORITY || 'P0').trim().toUpperCase(),
  targetId: (process.env.TARGET_ID || '').trim(),
  runVoice: (process.env.RUN_VOICE || 'true') === 'true',
  runVideo: (process.env.RUN_VIDEO || 'true') === 'true',
  forceRegen: (process.env.FORCE_REGEN || 'false') === 'true',
  dryRun: (process.env.DRY_RUN || 'false') === 'true'
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

function sha256Text(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex').slice(0, 16);
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').slice(0, 16);
}

function loadCache() {
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    return { voices: raw.voices || {}, videos: raw.videos || {} };
  } catch {
    return { voices: {}, videos: {} };
  }
}

function saveCache(cache) {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n', 'utf8');
}

function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function probeDurationSec(filePath) {
  try {
    const out = execFileSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath
    ], { encoding: 'utf8' }).trim();
    const sec = Number(out);
    return Number.isFinite(sec) ? sec : 0;
  } catch {
    return -1; // 無 ffprobe 時回傳 -1 代表略過時長檢查
  }
}

let fishClient = null;
async function synthesizeFish(text, referenceId) {
  if (!CFG.apiKey) throw new Error('尚未設定 GitHub Secret: FISH_API_KEY');
  if (!fishClient) {
    const { FishAudioClient } = await import('fish-audio');
    fishClient = new FishAudioClient({ apiKey: CFG.apiKey });
  }
  const res = await fishClient.textToSpeech.convert(
    { text, reference_id: referenceId, format: 'mp3' },
    CFG.model
  );
  if (Buffer.isBuffer(res)) return res;
  if (res instanceof Uint8Array) return Buffer.from(res);
  if (res && typeof res.arrayBuffer === 'function') return Buffer.from(await res.arrayBuffer());
  if (res && typeof res.getReader === 'function') return Buffer.from(await new Response(res).arrayBuffer());
  if (res && Symbol.asyncIterator in res) {
    const chunks = [];
    for await (const ch of res) chunks.push(Buffer.from(ch));
    return Buffer.concat(chunks);
  }
  throw new Error('無法解析 Fish Audio 回傳的音訊串流');
}

async function generateVoiceWithRetry(text, refId, outPath, specs, useFfmpeg) {
  await fsp.mkdir(path.dirname(outPath), { recursive: true });
  const rawTmp = `${outPath}.raw.tmp`;
  const normTmp = `${outPath}.norm.tmp.mp3`;
  const minBytes = specs.min_bytes || 4096;

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const buf = await synthesizeFish(text, refId);
      await fsp.writeFile(rawTmp, buf);

      if (buf.length < minBytes) {
        throw new Error(`回傳音檔過小 (${buf.length} bytes)，疑似失敗`);
      }

      if (useFfmpeg) {
        execFileSync('ffmpeg', [
          '-y', '-loglevel', 'error',
          '-i', rawTmp,
          '-af', `loudnorm=I=${specs.loudness_lufs || -16}:TP=-1.5:LRA=11`,
          '-ar', String(specs.sample_rate || 44100),
          '-b:a', specs.bitrate || '128k',
          normTmp
        ]);
        const stat = await fsp.stat(normTmp);
        if (stat.size < minBytes) throw new Error(`正規化後檔案過小 (${stat.size} bytes)`);
        const dur = probeDurationSec(normTmp);
        if (dur >= 0 && dur < 0.25) throw new Error(`音訊時長異常 (${dur}s)`);
        await fsp.rename(normTmp, outPath); // 原子替換
        await fsp.rm(rawTmp, { force: true });
      } else {
        await fsp.rename(rawTmp, outPath);
      }
      return;
    } catch (err) {
      lastErr = err;
      await fsp.rm(rawTmp, { force: true }).catch(() => {});
      await fsp.rm(normTmp, { force: true }).catch(() => {});
      if (attempt < 3) {
        const waitMs = attempt * 2500;
        console.warn(`  ⚠️ 第 ${attempt} 次失敗（${err.message}），${waitMs / 1000}s 後重試...`);
        await sleep(waitMs);
      }
    }
  }
  throw lastErr;
}

function matchTarget(item) {
  if (CFG.targetId) return item.id.toLowerCase() === CFG.targetId.toLowerCase();
  if (CFG.priority === 'ALL') return true;
  return String(item.priority || '').toUpperCase() === CFG.priority;
}

function listDirFilesCaseMap(dirPath) {
  const map = new Map();
  if (!fs.existsSync(dirPath)) return map;
  for (const name of fs.readdirSync(dirPath)) {
    map.set(name.toLowerCase(), name);
  }
  return map;
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('找不到 tools/manifest.json');
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const cache = loadCache();
  const useFfmpeg = hasFfmpeg();
  const voiceSpecs = manifest.specs?.voice || {};
  const videoSpecs = manifest.specs?.video || {};

  const groups = [
    ...(manifest.skins || []).map(s => ({ ...s, _type: 'skin' })),
    ...(manifest.heroes || []).map(h => ({ ...h, _type: 'hero' }))
  ].filter(matchTarget);

  console.log(`🚀 啟動 V7.0 素材流水線 | 模式: ${CFG.dryRun ? 'DRY RUN(僅健檢)' : '正式執行'} | 對象數: ${groups.length} | FFmpeg: ${useFfmpeg ? 'OK' : '無'}`);

  const stats = {
    voiceGenerated: 0, voiceSkipped: 0, voiceAdopted: 0, voiceUnconfigured: 0, voiceFailed: [],
    videoEncoded: 0, videoSkipped: 0, posterExtracted: 0, videoFailed: [],
    missingFiles: [], corruptFiles: [], caseWarnings: []
  };

  // ==================== 1. 語音批次站（Fish Audio ＋ Hash 防重複） ====================
  if (CFG.runVoice) {
    for (const g of groups) {
      const refId = String(g.fish_reference_id || '').trim();
      const refReady = refId && !refId.startsWith('REPLACE_WITH_');

      for (const v of (g.voices || [])) {
        const outPath = path.resolve(v.file);
        const exists = fs.existsSync(outPath);
        const size = exists ? fs.statSync(outPath).size : 0;
        const minBytes = voiceSpecs.min_bytes || 4096;
        const sig = sha256Text(`${CFG.model}|${refId}|${v.text}`);

        // 保護既有手動語音：檔案已存在且健康，首次納管快取不重花錢
        if (!CFG.forceRegen && exists && size >= minBytes) {
          if (!cache.voices[v.key]) {
            cache.voices[v.key] = sig;
            stats.voiceAdopted++;
            console.log(`[ADOPT] 納管既有語音：${v.file}`);
            if (!CFG.dryRun) saveCache(cache);
            continue;
          }
          if (cache.voices[v.key] === sig) {
            stats.voiceSkipped++;
            continue;
          }
        }

        if (!refReady) {
          stats.voiceUnconfigured++;
          console.log(`[WAIT]  略過 ${v.file}（${g.id} 尚未填入 fish_reference_id）`);
          continue;
        }

        if (CFG.dryRun) {
          console.log(`[PLAN]  待生成語音：${v.file}`);
          continue;
        }

        console.log(`[GEN]   生成語音：${v.file}`);
        try {
          await generateVoiceWithRetry(v.text, refId, outPath, voiceSpecs, useFfmpeg);
          cache.voices[v.key] = sig;
          saveCache(cache);
          stats.voiceGenerated++;
          await sleep(400);
        } catch (err) {
          console.error(`[FAIL]  ${v.file} -> ${err.message}`);
          stats.voiceFailed.push({ file: v.file, error: err.message });
        }
      }
    }
  }

  // ==================== 2. 影片規格化站（assets_raw/video -> video/） ====================
  if (CFG.runVideo && useFfmpeg) {
    for (const g of groups) {
      for (const vid of (g.videos || [])) {
        const rawPath = path.resolve(vid.raw);
        const outPath = path.resolve(vid.file);
        if (!fs.existsSync(rawPath)) continue;

        const rawHash = sha256File(rawPath);
        const outExists = fs.existsSync(outPath) && fs.statSync(outPath).size > 10240;

        if (!CFG.forceRegen && outExists && cache.videos[vid.file] === rawHash) {
          stats.videoSkipped++;
          continue;
        }

        if (CFG.dryRun) {
          console.log(`[PLAN]  待壓縮影片：${vid.raw} -> ${vid.file}`);
          continue;
        }

        console.log(`[VIDEO] 壓縮規格化：${vid.raw} -> ${vid.file}`);
        try {
          await fsp.mkdir(path.dirname(outPath), { recursive: true });
          const tmpOut = `${outPath}.tmp.mp4`;
          const maxW = videoSpecs.max_width || 720;
          execFileSync('ffmpeg', [
            '-y', '-loglevel', 'error',
            '-i', rawPath,
            '-c:v', videoSpecs.codec || 'libx264',
            '-profile:v', 'main',
            '-pix_fmt', videoSpecs.pix_fmt || 'yuv420p',
            '-crf', '24',
            '-vf', `scale='min(${maxW},iw)':-2`,
            '-movflags', '+faststart',
            '-an',
            tmpOut
          ]);
          if (fs.statSync(tmpOut).size < 10240) throw new Error('壓縮後影片異常過小');
          await fsp.rename(tmpOut, outPath);
          cache.videos[vid.file] = rawHash;
          saveCache(cache);
          stats.videoEncoded++;
        } catch (err) {
          console.error(`[FAIL]  ${vid.file} -> ${err.message}`);
          stats.videoFailed.push({ file: vid.file, error: err.message });
        }
      }

      // 若時裝缺少靜態平面圖，自動從已壓縮影片抽高清首幀至 skins/<id>.jpg
      if (g._type === 'skin' && g.image && !CFG.dryRun) {
        const imgCandidates = [g.image.file, ...(g.image.fallback || [])];
        const hasImg = imgCandidates.some(p => fs.existsSync(path.resolve(p)));
        if (!hasImg) {
          const srcVid = (g.videos || []).map(x => path.resolve(x.file)).find(p => fs.existsSync(p));
          if (srcVid) {
            const posterPath = path.resolve(`skins/${g.id}.jpg`);
            await fsp.mkdir(path.dirname(posterPath), { recursive: true });
            try {
              execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.2', '-i', srcVid, '-vframes', '1', '-q:v', '2', posterPath]);
              stats.posterExtracted++;
              console.log(`[IMG]   自動擷取平面立繪首幀：skins/${g.id}.jpg`);
            } catch {}
          }
        }
      }
    }
  }

  // ==================== 3. 發佈前自動健檢（缺檔／壞檔／大小寫） ====================
  const voiceDirMap = listDirFilesCaseMap(path.resolve('audio/voice'));
  const videoDirMap = listDirFilesCaseMap(path.resolve('video'));

  for (const g of groups) {
    for (const v of (g.voices || [])) {
      const p = path.resolve(v.file);
      const base = path.basename(v.file);
      if (!fs.existsSync(p)) {
        const wrongCase = voiceDirMap.get(base.toLowerCase());
        if (wrongCase && wrongCase !== base) {
          stats.caseWarnings.push(`audio/voice/${wrongCase} (應為 ${base})`);
        } else {
          stats.missingFiles.push(v.file);
        }
      } else {
        const sz = fs.statSync(p).size;
        if (sz < 4096) stats.corruptFiles.push(`${v.file} (${sz} bytes)`);
      }
    }
    for (const vid of (g.videos || [])) {
      const p = path.resolve(vid.file);
      const base = path.basename(vid.file);
      if (fs.existsSync(p)) {
        const sz = fs.statSync(p).size;
        if (sz < 10240) stats.corruptFiles.push(`${vid.file} (${sz} bytes)`);
      } else {
        const wrongCase = videoDirMap.get(base.toLowerCase());
        if (wrongCase && wrongCase !== base) {
          stats.caseWarnings.push(`video/${wrongCase} (應為 ${base})`);
        }
      }
    }
  }

  // ==================== 4. 輸出報告至終端機與 GitHub Actions Summary ====================
  const lines = [
    `## 🎬 緋紅女武神 V7.0 素材流水線報告`,
    `- **模式**：${CFG.dryRun ? '🧪 Dry Run（僅健檢）' : '⚡ 正式產出'}｜**範圍**：${CFG.targetId || CFG.priority}｜**模型**：\`${CFG.model}\``,
    `| 項目 | 數量 |`,
    `| :--- | :---: |`,
    `| 🎙️ 新生成語音 | **${stats.voiceGenerated}** |`,
    `| ⏭️ 指紋相同跳過（防重複） | ${stats.voiceSkipped} |`,
    `| 🛡️ 納管既有手動語音 | ${stats.voiceAdopted} |`,
    `| ⏳ 待填聲線 ID 略過 | ${stats.voiceUnconfigured} |`,
    `| 🎞️ 規格化影片 / 抽首幀 | ${stats.videoEncoded} / ${stats.posterExtracted} |`,
    `| ❌ 本次失敗數 | ${stats.voiceFailed.length + stats.videoFailed.length} |`,
    `| ⚠️ 尚未補齊的語音檔 | ${stats.missingFiles.length} |`,
    `| 🚫 壞檔 / 大小寫錯誤 | ${stats.corruptFiles.length} / ${stats.caseWarnings.length} |`
  ];

  if (stats.voiceFailed.length) {
    lines.push('\n### ❌ 語音失敗清單', ...stats.voiceFailed.map(x => `- \`${x.file}\`: ${x.error}`));
  }
  if (stats.caseWarnings.length) {
    lines.push('\n### 🔤 大小寫錯誤（請修正否則 GitHub Pages 會 404）', ...stats.caseWarnings.map(x => `- \`${x}\``));
  }
  if (stats.corruptFiles.length) {
    lines.push('\n### 🚫 異常壞檔', ...stats.corruptFiles.map(x => `- \`${x}\``));
  }
  if (stats.missingFiles.length) {
    lines.push(`\n### 📋 尚缺語音檔（顯示前 20 筆）`, ...stats.missingFiles.slice(0, 20).map(x => `- \`${x}\``));
  }

  const report = lines.join('\n');
  console.log('\n' + report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n', 'utf8');
  }
}

main().catch(err => {
  console.error('💥 流水線異常中止：', err);
  process.exit(1);
});
