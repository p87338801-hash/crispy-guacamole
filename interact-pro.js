/* ============================================================================
 * 💖 緋紅女武神 RPG — Phase 3 互動室深度修復 ＋ 發光熱點特別互動 (interact-pro.js)
 * 1. 修復：換裝/切模式黑屏、特寫影片誤觸下半身、連點斷音、29支HEAD請求塞車、好感雲端同步
 * 2. 新增：特別互動模式（滑動擦拭＋點擊發光點、SVG 進度環、Canvas 粒子軌跡、動態鏡頭焦點）
 * ============================================================================ */
(function () {
  if (window.__P3_INTERACT_LOADED__) return;
  window.__P3_INTERACT_LOADED__ = true;

  const FALLBACK_EVENTS = [
    {
      id: 'EV_H10_BASE', heroId: 'H10', skinId: '', title: '龍帝王座・專屬撫慰',
      cg: 'cg/ev_h10_base.jpg', theme: 'base', reward: { dia: 200, chests: 15, aff: 5 },
      steps: [
        { mode: 'rub', x: 0.50, y: 0.24, hint: '輕撫銀髮與龍角，安撫激戰後的女武神', voiceKind: 'head', voiceNum: 1, line: '大膽…竟敢觸碰龍帝之首與龍角？…罷了，唯獨你例外。' },
        { mode: 'tap', x: 0.50, y: 0.40, hint: '輕觸胸口光點，確認彼此的心跳', voiceKind: 'chest', voiceNum: 2, line: '吾之龍心正為你炙熱鼓動…這份寵愛僅屬於指揮官一人。' }
      ],
      finishLine: '唯有指揮官，能讓吾卸下所有防備。'
    }
  ];

  const P3 = {
    events: [],
    cgCache: {},
    preloaded: {},
    lastVoiceStartMs: 0,
    activeEv: null,
    stepIdx: 0,
    stepProg: 0,
    done: false,
    dragging: false,
    lastPtr: null,
    rafId: 0,
    lastTs: 0,
    particles: [],
    trails: [],
    rings: [],
    pulseT: 0,
    booted: false
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  async function checkMedia(url) {
    if (!url) return false;
    if (P3.cgCache[url] !== undefined) return P3.cgCache[url];
    if (typeof probeMedia === 'function') {
      const ok = await probeMedia(url);
      P3.cgCache[url] = ok;
      return ok;
    }
    try {
      const r = await fetch(url, { method: 'HEAD' });
      P3.cgCache[url] = r.ok;
      return r.ok;
    } catch {
      P3.cgCache[url] = false;
      return false;
    }
  }

  /* ==================== A. 原版互動室 5 項核心修復 ==================== */
  function patchNativeInteractRoom() {
    if (typeof INT === 'undefined') return;

    // 1. 好感度雲端化（合併本機與 G.data.affection，避免換機歸零）
    window.getHeroAffection = function (hid) {
      const lsKey = 'valk_aff_' + (typeof UID !== 'undefined' ? UID : '') + '_' + hid;
      let localVal = 1;
      try { localVal = Number(localStorage.getItem(lsKey)) || 1; } catch {}
      const cloudVal = (window.G && G.data && G.data.affection && Number(G.data.affection[hid])) || 0;
      return Math.max(1, localVal, cloudVal);
    };

    window.addHeroAffection = function (hid, inc = 1) {
      const next = window.getHeroAffection(hid) + inc;
      const lsKey = 'valk_aff_' + (typeof UID !== 'undefined' ? UID : '') + '_' + hid;
      try { localStorage.setItem(lsKey, String(next)); } catch {}
      if (window.G && G.data) {
        if (!G.data.affection || typeof G.data.affection !== 'object') G.data.affection = {};
        G.data.affection[hid] = next;
        G.dirty = true;
      }
      return next;
    };

    // 2. 精簡語音預載（從 29 支 HEAD 降為 4 支核心音檔，不拖慢影片解碼）
    window.preloadHeroVoices = function (prefix) {
      if (!prefix || P3.preloaded[prefix]) return;
      P3.preloaded[prefix] = true;
      const core = ['idle', 'head_1', 'chest_1', 'hand_1'];
      Promise.all(core.map(s => checkMedia(`audio/voice/${prefix}_${s}.mp3`))).then(arr => {
        if (arr.some(Boolean) && typeof DIAG !== 'undefined') DIAG.mp3VoiceReady = true;
      });
    };

    // 3. 消滅黑屏：僅當影片真正 active 顯示時才算影片渲染中，否則底層 Canvas 持續補位
    window.isVideoRenderActive = function () {
      if (INT.renderMode !== 'video' || !INT.hasVideo) return false;
      const [vA, vB] = typeof getIntVideos === 'function' ? getIntVideos() : [null, null];
      return !!((vA && vA.classList.contains('active')) || (vB && vB.classList.contains('active')));
    };

    // 4. 無影片角色自動隱藏「動態演出」鈕
    const origUpdateModeUI = window.updateRenderModeUI;
    window.updateRenderModeUI = function () {
      if (typeof origUpdateModeUI === 'function') origUpdateModeUI();
      const btn = document.getElementById('intModeBtn');
      if (btn) btn.style.display = INT.hasVideo ? 'inline-flex' : 'none';
    };

    const origToggleMode = window.toggleInteractRenderMode;
    window.toggleInteractRenderMode = function () {
      if (!INT.hasVideo) {
        if (typeof showToast === 'function') showToast('🖼️ 此角色目前為高清立繪模式');
        return;
      }
      if (typeof origToggleMode === 'function') origToggleMode();
    };

    // 5. 重寫影片載入：確認首幀就緒前保留底圖不黑屏，並於探測完成後更新模式按鈕顯隱
    window.initHeroStageVideos = async function (hid) {
      const seq = ++INT.loadSeq;
      clearTimeout(INT.fadeTimer);
      INT.baseUrl = ''; INT.reactUrl = ''; INT.hasVideo = false; INT.mode = 'base'; INT.switching = false;
      INT.staticBackdropDrawn = false;
      const [vA, vB] = typeof getIntVideos === 'function' ? getIntVideos() : [null, null];
      const stage = document.getElementById('intStage');
      [vA, vB].forEach(v => { if (v) { try { v.pause(); } catch {} v.classList.remove('active'); } });
      if (stage) stage.classList.remove('pose-dance', 'pose-heart');
      window.updateRenderModeUI();

      const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
      const sk = sid && typeof getSkinInfo === 'function' ? getSkinInfo(sid) : null;
      let prefix = hid;

      if (sk && sk.videoPrefix) {
        const [skDance, skIdle, skHeart, skShy] = await Promise.all([
          checkMedia(`video/${sk.videoPrefix}_dance.mp4`),
          checkMedia(`video/${sk.videoPrefix}_idle.mp4`),
          checkMedia(`video/${sk.videoPrefix}_heart.mp4`),
          checkMedia(`video/${sk.videoPrefix}_shy.mp4`)
        ]);
        if (!INT.open || seq !== INT.loadSeq) return;
        if (skDance || skIdle || skHeart || skShy) {
          INT.baseUrl = skDance ? `video/${sk.videoPrefix}_dance.mp4` : (skIdle ? `video/${sk.videoPrefix}_idle.mp4` : '');
          INT.reactUrl = skHeart ? `video/${sk.videoPrefix}_heart.mp4` : (skShy ? `video/${sk.videoPrefix}_shy.mp4` : '');
          if (typeof SKIN_RESOLVED_IMG !== 'undefined' && typeof SKIN_VIDEO_POSTER !== 'undefined' &&
              !SKIN_RESOLVED_IMG[sk.id] && !SKIN_VIDEO_POSTER[sk.id] && typeof captureSkinPosterFromVideo === 'function') {
            captureSkinPosterFromVideo(sk.id, skIdle ? `video/${sk.videoPrefix}_idle.mp4` : INT.baseUrl);
          }
        } else if (typeof SKIN_RESOLVED_IMG !== 'undefined' && SKIN_RESOLVED_IMG[sk.id]) {
          window.updateRenderModeUI();
          return;
        }
      }

      if (!INT.baseUrl && !INT.reactUrl) {
        const [hasDance, hasIdle, hasHeart, hasShy] = await Promise.all([
          checkMedia(`video/${prefix}_dance.mp4`),
          checkMedia(`video/${prefix}_idle.mp4`),
          checkMedia(`video/${prefix}_heart.mp4`),
          checkMedia(`video/${prefix}_shy.mp4`)
        ]);
        if (!INT.open || seq !== INT.loadSeq) return;
        INT.baseUrl = hasDance ? `video/${prefix}_dance.mp4` : (hasIdle ? `video/${prefix}_idle.mp4` : '');
        INT.reactUrl = hasHeart ? `video/${prefix}_heart.mp4` : (hasShy ? `video/${prefix}_shy.mp4` : '');
      }

      if (!INT.baseUrl && !INT.reactUrl) {
        window.updateRenderModeUI();
        return;
      }
      if (!INT.baseUrl) INT.baseUrl = INT.reactUrl;
      if (typeof DIAG !== 'undefined') DIAG.mp4Ready = true;

      if (vA) {
        vA.muted = true; vA.playsInline = true; vA.loop = true;
        if (vA.getAttribute('data-src') !== INT.baseUrl) { vA.setAttribute('data-src', INT.baseUrl); vA.src = INT.baseUrl; vA.load(); }
      }
      if (INT.reactUrl && vB && INT.reactUrl !== INT.baseUrl) {
        vB.muted = true; vB.playsInline = true; vB.loop = false;
        if (vB.getAttribute('data-src') !== INT.reactUrl) { vB.setAttribute('data-src', INT.reactUrl); vB.src = INT.reactUrl; vB.load(); }
      } else if (vB) {
        vB.removeAttribute('src'); vB.removeAttribute('data-src'); try { vB.load(); } catch {}
      }

      INT.hasVideo = true;
      window.updateRenderModeUI();
      if (INT.renderMode === 'live2d' || !vA) return;

      try { vA.currentTime = 0; } catch {}
      try { await vA.play(); } catch {}
      if (typeof waitVideoFirstFrame === 'function') await waitVideoFirstFrame(vA, 1100, false);
      if (!INT.open || seq !== INT.loadSeq || INT.renderMode !== 'video') return;

      vA.classList.add('active');
      INT.staticBackdropDrawn = false;
      if (stage) stage.classList.add('pose-dance');
      window.updateRenderModeUI();
    };

    // 6. 特寫影片期間鎖定上半身熱區（防止摸頭動畫播到一半跳出雙腿/龍翼）
    const origDetect = window.detectTouchPart;
    window.detectTouchPart = function (tx, ty, stageW, stageH) {
      if (window.isVideoRenderActive() && INT.mode === 'react') {
        return ty < stageH * 0.55 ? 'head' : 'chest';
      }
      return typeof origDetect === 'function' ? origDetect(tx, ty, stageW, stageH) : 'head';
    };

    // 7. 跨部位防連點斷音（語音剛起音 1.1 秒內只出視覺特效，不粗暴掐斷語音）
    const origTouch = window.triggerBodyTouch;
    window.triggerBodyTouch = function (part, tx, ty, xRatio) {
      const now = performance.now();
      if (part && typeof isVoiceSpeaking === 'function' && isVoiceSpeaking()) {
        const elapsed = now - P3.lastVoiceStartMs;
        if (INT.mode === 'react' || elapsed < 1100) {
          if (typeof triggerPartImpulse === 'function') triggerPartImpulse(part, xRatio);
          const meta = (typeof PART_META !== 'undefined' && PART_META[part]) || { color: '#f472b6', sparks: ['💕', '✨'] };
          if (typeof spawnIntRipple === 'function') spawnIntRipple(tx, ty, meta.color);
          if (typeof spawnIntSparks === 'function') spawnIntSparks(tx, ty, meta.sparks, 5);
          return;
        }
      }
      if (part) P3.lastVoiceStartMs = now;
      if (typeof origTouch === 'function') origTouch(part, tx, ty, xRatio);
    };

    // 8. 開關互動室時控制 Toast 位置不遮擋角色頭像列
    const origOpenInt = window.openInteractModal;
    window.openInteractModal = function (heroId) {
      document.body.classList.add('p3-top-toast');
      if (typeof origOpenInt === 'function') origOpenInt(heroId);
      ensureSpecialBtn();
    };
    const origCloseModals = window.closeModals;
    window.closeModals = function () {
      document.body.classList.remove('p3-top-toast');
      if (typeof origCloseModals === 'function') origCloseModals();
    };
  }

  /* ==================== B. 特別互動小遊戲（樣式 ＋ DOM） ==================== */
  function injectStyles() {
    if (document.getElementById('p3-interact-style')) return;
    const style = document.createElement('style');
    style.id = 'p3-interact-style';
    style.textContent = `
      /* 互動室開啟時，Toast 自動移至頂部不擋底部頭像列 */
      body.p3-top-toast .toast {
        bottom: auto !important;
        top: calc(env(safe-area-inset-top, 10px) + 54px) !important;
      }

      /* 互動室右上「✨ 特別互動」入口鈕 */
      #p3SpecialBtn {
        background: linear-gradient(135deg, rgba(225, 29, 72, 0.9), rgba(147, 51, 234, 0.9));
        border: 1px solid #f5d076; color: #fffbeb; border-radius: 99px;
        padding: 4px 10px; font-weight: 900; font-size: 10px; cursor: pointer;
        box-shadow: 0 4px 14px rgba(225, 29, 72, 0.45);
        animation: p3BtnGlow 2.2s ease-in-out infinite;
      }
      @keyframes p3BtnGlow {
        0%, 100% { box-shadow: 0 4px 12px rgba(225, 29, 72, 0.4); }
        50% { box-shadow: 0 4px 18px rgba(245, 208, 118, 0.75); }
      }

      /* --- 滿版特別互動舞台 --- */
      #p3EventOverlay {
        position: fixed; inset: 0; z-index: 145; display: none; justify-content: center;
        background: #04060c;
      }
      #p3EventOverlay.open { display: flex; }
      .p3-shell {
        position: relative; width: 100%; max-width: 480px; height: 100vh; height: 100dvh;
        overflow: hidden; background: #070a14; touch-action: none;
        border-left: 1px solid rgba(245, 208, 118, 0.16);
        border-right: 1px solid rgba(245, 208, 118, 0.16);
      }

      /* 動態鏡頭層（依步驟焦點柔和拉近與呼吸） */
      .p3-cam {
        position: absolute; inset: 0; z-index: 1;
        transform-origin: 50% 45%;
        transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .p3-bg-blur {
        position: absolute; inset: -16px; background-size: cover; background-position: center;
        filter: blur(12px) brightness(0.42) saturate(1.15); transform: scale(1.08);
      }
      .p3-cg {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: 50% 18%;
        transition: filter 0.35s ease;
      }
      .p3-cg.portrait-fallback {
        object-fit: cover; object-position: 50% 14%;
        transform: scale(1.22); transform-origin: 50% 16%;
      }
      .p3-cam.blush .p3-cg { filter: saturate(1.12) brightness(1.05); }

      /* 心跳氛圍紅暈與暗角 */
      .p3-vignette {
        position: absolute; inset: 0; z-index: 2; pointer-events: none;
        background:
          radial-gradient(circle at 50% 42%, transparent 45%, rgba(5, 7, 15, 0.78) 100%),
          linear-gradient(180deg, rgba(5, 7, 15, 0.72) 0%, transparent 22%, transparent 70%, rgba(5, 7, 15, 0.92) 100%);
        transition: box-shadow 0.35s ease;
      }
      .p3-vignette.heartbeat {
        box-shadow: inset 0 0 72px rgba(244, 63, 94, 0.48);
      }

      /* Canvas 粒子與擦拭流光層 */
      canvas#p3FxCanvas {
        position: absolute; inset: 0; width: 100%; height: 100%;
        z-index: 4; pointer-events: none;
      }

      /* 頂部列：左上返回＋右上引導進度卡 */
      .p3-top {
        position: absolute; top: 0; left: 0; right: 0; z-index: 12;
        padding: calc(env(safe-area-inset-top, 10px) + 10px) 12px 0;
        display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;
        pointer-events: none;
      }
      .p3-back-btn {
        pointer-events: auto;
        background: rgba(10, 14, 28, 0.78); backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.48); color: #fef3c7;
        border-radius: 99px; padding: 6px 12px; font-size: 11px; font-weight: 900; cursor: pointer;
      }
      .p3-guide-card {
        pointer-events: auto; width: 215px;
        background: linear-gradient(145deg, rgba(16, 22, 42, 0.86), rgba(9, 13, 24, 0.92));
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(245, 208, 118, 0.55); border-radius: 14px;
        padding: 8px 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
      }
      .p3-guide-head {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 10px; font-weight: 900; color: #f5d076;
      }
      .p3-guide-hint {
        font-size: 11px; font-weight: 700; color: #f8fafc; margin-top: 4px; line-height: 1.35;
      }
      .p3-prog-track {
        height: 6px; border-radius: 99px; overflow: hidden; margin-top: 6px;
        background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(245, 208, 118, 0.3);
      }
      .p3-prog-fill {
        height: 100%; width: 0%;
        background: linear-gradient(90deg, #f472b6, #f5d076, #fef08a);
        transition: width 0.12s linear;
      }

      /* 發光互動熱點（SVG 進度環 ＋ 脈動光核） */
      #p3HotspotLayer { position: absolute; inset: 0; z-index: 6; pointer-events: none; }
      .p3-hotspot {
        position: absolute; width: 88px; height: 88px; margin-left: -44px; margin-top: -44px;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.2s ease, opacity 0.28s ease;
      }
      .p3-hotspot.active { transform: scale(1.08); }
      .p3-hs-pulse {
        position: absolute; inset: 6px; border-radius: 50%;
        border: 2px solid rgba(245, 208, 118, 0.75);
        animation: p3RingPulse 1.6s ease-out infinite;
      }
      @keyframes p3RingPulse {
        0% { transform: scale(0.75); opacity: 0.95; }
        100% { transform: scale(1.48); opacity: 0; }
      }
      .p3-hs-core {
        width: 34px; height: 34px; border-radius: 50%;
        background: radial-gradient(circle, #fffbeb 0%, #f5d076 42%, rgba(244, 114, 182, 0.65) 75%, transparent 100%);
        box-shadow: 0 0 22px rgba(245, 208, 118, 0.92), 0 0 38px rgba(244, 114, 182, 0.55);
        display: flex; align-items: center; justify-content: center;
        font-size: 15px;
      }
      .p3-hs-svg { position: absolute; inset: 0; width: 88px; height: 88px; transform: rotate(-90deg); }
      .p3-hs-tag {
        position: absolute; top: 82px; white-space: nowrap;
        background: rgba(10, 14, 28, 0.86); border: 1px solid rgba(245, 208, 118, 0.6);
        color: #fef3c7; font-size: 9.5px; font-weight: 900; padding: 2px 8px; border-radius: 99px;
      }

      /* 底部暗金琉璃對話條 */
      .p3-sub-box {
        position: absolute; left: 12px; right: 12px;
        bottom: calc(env(safe-area-inset-bottom, 12px) + 16px); z-index: 12;
        background: linear-gradient(180deg, rgba(16, 22, 42, 0.88), rgba(8, 11, 22, 0.94));
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(245, 208, 118, 0.55); border-radius: 16px;
        padding: 12px 14px; text-align: center;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.68);
      }
      .p3-sub-name {
        display: inline-block; font-size: 10.5px; font-weight: 900; color: #f5d076;
        letter-spacing: 1px; margin-bottom: 4px;
      }
      .p3-sub-txt { font-size: 12.5px; font-weight: 700; color: #fef3c7; line-height: 1.55; }
      .p3-finish-btn {
        display: none; margin-top: 10px; width: 100%; padding: 9px; border-radius: 99px;
        background: linear-gradient(180deg, #fef08a 0%, #f5d076 52%, #c6923a 100%);
        border: 1.5px solid #fffbeb; color: #241605; font-size: 13px; font-weight: 900; cursor: pointer;
      }
      .p3-finish-btn.show { display: block; }
    `;
    document.head.appendChild(style);
  }

  function ensureSpecialBtn() {
    const topRight = document.getElementById('intTopRight');
    if (!topRight || document.getElementById('p3SpecialBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'p3SpecialBtn';
    btn.textContent = '✨ 特別互動';
    btn.onclick = (e) => { e.stopPropagation(); P3Event.openForCurrent(); };
    topRight.appendChild(btn);
  }

  function injectOverlayDOM() {
    if (document.getElementById('p3EventOverlay')) return;
    const div = document.createElement('div');
    div.id = 'p3EventOverlay';
    div.innerHTML = `
      <div class="p3-shell" id="p3EvStage">
        <div class="p3-cam" id="p3EvCam">
          <div class="p3-bg-blur" id="p3EvBg"></div>
          <img class="p3-cg" id="p3EvCg" src="" alt="" />
        </div>
        <div class="p3-vignette" id="p3EvVig"></div>
        <canvas id="p3FxCanvas"></canvas>
        <div id="p3HotspotLayer"></div>

        <div class="p3-top">
          <button class="p3-back-btn" onclick="P3Event.close()">✕ 返回</button>
          <div class="p3-guide-card">
            <div class="p3-guide-head">
              <span id="p3EvTitle">✨ 特別互動</span>
              <span id="p3EvStepLbl">1 / 3</span>
            </div>
            <div class="p3-guide-hint" id="p3EvHint">點擊或滑動發光處與女武神互動</div>
            <div class="p3-prog-track"><div class="p3-prog-fill" id="p3EvProgFill"></div></div>
          </div>
        </div>

        <div class="p3-sub-box">
          <div class="p3-sub-name" id="p3EvSpeaker">緋紅龍女帝</div>
          <div class="p3-sub-txt" id="p3EvSub">「準備好了嗎？照著光點觸碰看看吧。」</div>
          <button class="p3-finish-btn" id="p3EvFinishBtn" onclick="P3Event.claimAndClose()">🎁 領取羈絆獎勵並返回</button>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    bindEventStageInput();
  }

  /* ==================== C. 發光熱點物理、擦拭軌跡與粒子循環 ==================== */
  function spawnEventBurst(x, y, theme, count = 10) {
    const pal = theme === 'swim'
      ? ['#bae6fd', '#38bdf8', '#ffffff']
      : theme === 'jk'
        ? ['#fbcfe8', '#f472b6', '#f5d076']
        : ['#f5d076', '#fb7185', '#fef08a'];
    for (let i = 0; i < count; i++) {
      if (P3.particles.length > 90) P3.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 95;
      P3.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 24,
        r: 2.2 + Math.random() * 3.4,
        col: pal[i % pal.length],
        life: 0.72, maxLife: 0.72
      });
    }
    P3.rings.push({ x, y, col: pal[0], life: 0.45, maxLife: 0.45 });
  }

  function renderHotspotUI() {
    const layer = document.getElementById('p3HotspotLayer');
    const ev = P3.activeEv;
    if (!layer || !ev) return;

    if (P3.done || P3.stepIdx >= ev.steps.length) {
      layer.innerHTML = '';
      return;
    }

    const step = ev.steps[P3.stepIdx];
    const pct = Math.max(0, Math.min(100, P3.stepProg));
    const circum = 2 * Math.PI * 36;
    const offset = circum * (1 - pct / 100);
    const icon = step.mode === 'rub' ? '✨' : '💕';
    const tag = step.mode === 'rub' ? '滑動輕撫' : '輕觸光點';

    let hs = document.getElementById('p3ActiveHs');
    if (!hs || hs.getAttribute('data-step') !== String(P3.stepIdx)) {
      layer.innerHTML = `
        <div class="p3-hotspot" id="p3ActiveHs" data-step="${P3.stepIdx}" style="left:${step.x * 100}%;top:${step.y * 100}%;">
          <div class="p3-hs-pulse"></div>
          <svg class="p3-hs-svg" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r="36" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="4"></circle>
            <circle id="p3HsArc" cx="44" cy="44" r="36" fill="none" stroke="#f5d076" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${circum.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
          </svg>
          <div class="p3-hs-core">${icon}</div>
          <div class="p3-hs-tag">${tag} ${Math.round(pct)}%</div>
        </div>`;
    } else {
      const arc = document.getElementById('p3HsArc');
      const tagEl = hs.querySelector('.p3-hs-tag');
      if (arc) arc.setAttribute('stroke-dashoffset', offset.toFixed(1));
      if (tagEl) tagEl.textContent = `${tag} ${Math.round(pct)}%`;
    }

    const totalPct = ((P3.stepIdx + pct / 100) / ev.steps.length) * 100;
    const fill = document.getElementById('p3EvProgFill');
    if (fill) fill.style.width = `${Math.min(100, totalPct).toFixed(1)}%`;
  }

  function applyStepFocus() {
    const ev = P3.activeEv;
    const cam = document.getElementById('p3EvCam');
    const stepLbl = document.getElementById('p3EvStepLbl');
    const hintEl = document.getElementById('p3EvHint');
    if (!ev || !cam) return;

    if (P3.done || P3.stepIdx >= ev.steps.length) {
      cam.style.transform = 'scale(1.04) translate3d(0, 0, 0)';
      if (stepLbl) stepLbl.textContent = '已完成';
      if (hintEl) hintEl.textContent = '💖 羈絆共鳴達成！';
      return;
    }

    const st = ev.steps[P3.stepIdx];
    const tx = (0.5 - st.x) * 32;
    const ty = (0.45 - st.y) * 26;
    cam.style.transform = `scale(1.08) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    if (stepLbl) stepLbl.textContent = `${P3.stepIdx + 1} / ${ev.steps.length}`;
    if (hintEl) hintEl.textContent = st.hint || '觸碰發光區域';
    renderHotspotUI();
  }

  function completeCurrentStep(cx, cy) {
    const ev = P3.activeEv;
    if (!ev || P3.done) return;
    const st = ev.steps[P3.stepIdx];
    spawnEventBurst(cx, cy, ev.theme, 18);
    if (typeof playSfx === 'function') playSfx('equip');

    const cam = document.getElementById('p3EvCam');
    const vig = document.getElementById('p3EvVig');
    if (cam) { cam.classList.add('blush'); setTimeout(() => cam.classList.remove('blush'), 1600); }
    if (vig) { vig.classList.add('heartbeat'); setTimeout(() => vig.classList.remove('heartbeat'), 1400); }

    const sub = document.getElementById('p3EvSub');
    if (sub) sub.textContent = `「${st.line}」`;
    if (typeof speakHeroLine === 'function' && st.voiceKind) {
      speakHeroLine(ev.heroId, st.line, st.voiceKind, st.voiceNum || 1, ev.skinId || '', null);
    }

    P3.stepIdx++;
    P3.stepProg = 0;

    if (P3.stepIdx >= ev.steps.length) {
      P3.done = true;
      renderHotspotUI();
      applyStepFocus();
      const fill = document.getElementById('p3EvProgFill');
      if (fill) fill.style.width = '100%';
      setTimeout(() => {
        if (!P3.activeEv) return;
        if (sub) sub.textContent = `「${ev.finishLine || '今天的特別互動就到這裡囉。'}」`;
        const finBtn = document.getElementById('p3EvFinishBtn');
        if (finBtn) finBtn.classList.add('show');
        if (typeof playSfx === 'function') playSfx('lvup');
      }, 650);
    } else {
      applyStepFocus();
    }
  }

  function handlePointerProgress(clientX, clientY, isTap) {
    const ev = P3.activeEv;
    const stage = document.getElementById('p3EvStage');
    if (!ev || !stage || P3.done || P3.stepIdx >= ev.steps.length) return;

    const rect = stage.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const st = ev.steps[P3.stepIdx];
    const hx = st.x * rect.width;
    const hy = st.y * rect.height;
    const dist = Math.hypot(px - hx, py - hy);

    const hsEl = document.getElementById('p3ActiveHs');
    const inZone = dist <= 68;
    if (hsEl) hsEl.classList.toggle('active', inZone);
    if (!inZone) return;

    if (st.mode === 'tap' && isTap) {
      P3.stepProg = Math.min(100, P3.stepProg + 36);
      spawnEventBurst(px, py, ev.theme, 10);
      if (typeof playSfx === 'function') playSfx('voiceChime', 1 + P3.stepProg / 300);
      renderHotspotUI();
      if (P3.stepProg >= 100) completeCurrentStep(hx, hy);
    } else if (st.mode === 'rub' && !isTap && P3.lastPtr) {
      const moveDist = Math.hypot(px - P3.lastPtr.x, py - P3.lastPtr.y);
      if (moveDist > 2) {
        P3.stepProg = Math.min(100, P3.stepProg + moveDist * 0.42);
        P3.trails.push({ x: px, y: py, life: 0.34, maxLife: 0.34 });
        if (P3.trails.length > 26) P3.trails.shift();
        if (Math.random() < 0.38) spawnEventBurst(px, py, ev.theme, 2);
        renderHotspotUI();
        if (P3.stepProg >= 100) completeCurrentStep(hx, hy);
      }
    }
  }

  function bindEventStageInput() {
    const stage = document.getElementById('p3EvStage');
    if (!stage) return;

    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      if (typeof initAudio === 'function') initAudio();
      P3.dragging = true;
      const rect = stage.getBoundingClientRect();
      P3.lastPtr = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      handlePointerProgress(e.clientX, e.clientY, true);
    });

    stage.addEventListener('pointermove', e => {
      if (!P3.dragging) return;
      const rect = stage.getBoundingClientRect();
      handlePointerProgress(e.clientX, e.clientY, false);
      P3.lastPtr = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    });

    const end = () => {
      P3.dragging = false;
      P3.lastPtr = null;
      const hsEl = document.getElementById('p3ActiveHs');
      if (hsEl) hsEl.classList.remove('active');
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  function fxLoop(ts) {
    if (!P3.activeEv) { P3.rafId = 0; return; }
    P3.rafId = requestAnimationFrame(fxLoop);
    const cvs = document.getElementById('p3FxCanvas');
    const stage = document.getElementById('p3EvStage');
    if (!cvs || !stage) return;

    const dt = P3.lastTs ? Math.min(0.033, Math.max(0.008, (ts - P3.lastTs) / 1000)) : 0.016;
    P3.lastTs = ts;
    const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cvs.width !== Math.floor(w * dpr) || cvs.height !== Math.floor(h * dpr)) {
      cvs.width = Math.floor(w * dpr); cvs.height = Math.floor(h * dpr);
    }

    const c = cvs.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    // 繪製滑動擦拭流光絲帶
    if (P3.trails.length > 1) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let i = 1; i < P3.trails.length; i++) {
        const a = P3.trails[i - 1], b = P3.trails[i];
        const al = Math.max(0, b.life / b.maxLife);
        c.strokeStyle = '#f5d076';
        c.globalAlpha = al * 0.72;
        c.lineWidth = 8 * al;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
      c.restore();
    }
    for (let i = P3.trails.length - 1; i >= 0; i--) {
      P3.trails[i].life -= dt;
      if (P3.trails[i].life <= 0) P3.trails.splice(i, 1);
    }

    // 擴散光環
    for (let i = P3.rings.length - 1; i >= 0; i--) {
      const r = P3.rings[i];
      r.life -= dt;
      if (r.life <= 0) { P3.rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = r.col;
      c.globalAlpha = (1 - p) * 0.85;
      c.lineWidth = 2.6 * (1 - p);
      c.beginPath(); c.arc(r.x, r.y, 14 + p * 54, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // 粒子
    for (let i = P3.particles.length - 1; i >= 0; i--) {
      const pt = P3.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { P3.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 45 * dt;
      const al = Math.max(0, pt.life / pt.maxLife);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = pt.col;
      c.globalAlpha = al * 0.92;
      c.beginPath(); c.arc(pt.x, pt.y, pt.r * al, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  }

  /* ==================== D. 事件選配與對外 API ==================== */
  async function loadEvents() {
    try {
      const res = await fetch('data/events.json', { cache: 'no-cache' });
      if (res.ok) {
        const arr = await res.json();
        if (Array.isArray(arr) && arr.length) { P3.events = arr; return; }
      }
    } catch {}
    P3.events = FALLBACK_EVENTS;
  }

  function buildDynamicEventForHero(hid, sid) {
    const h = typeof getHeroInfo === 'function' ? getHeroInfo(hid) : { name: '女武神' };
    const vp = (window.HERO_VOICES && HERO_VOICES[hid]) || { parts: { head: ['指揮官的掌心好溫暖…'], chest: ['心跳聲快被聽見了…'] } };
    const headLine = (vp.parts && vp.parts.head && vp.parts.head[0]) || '指揮官的手好溫暖。';
    const chestLine = (vp.parts && vp.parts.chest && vp.parts.chest[0]) || '別靠這麼近，會害羞的。';
    return {
      id: `EV_${sid || hid}`, heroId: hid, skinId: sid || '',
      title: `${h.name}・專屬近距離`, cg: `cg/ev_${(sid || hid).toLowerCase()}.jpg`,
      theme: 'base', reward: { dia: 150, chests: 10, aff: 4 },
      steps: [
        { mode: 'rub', x: 0.50, y: 0.25, hint: `滑動輕撫${h.name}的頭髮`, voiceKind: 'head', voiceNum: 1, line: headLine },
        { mode: 'tap', x: 0.50, y: 0.42, hint: '輕觸光點傾聽她的心意', voiceKind: 'chest', voiceNum: 1, line: chestLine }
      ],
      finishLine: '能和指揮官這樣獨處，感覺所有疲勞都消失了。'
    };
  }

  function getTodayStr() {
    return (window.G && G.data && G.data.dailyDate) || new Date().toISOString().slice(0, 10);
  }

  window.P3Event = {
    async openForCurrent() {
      if (!window.G || !G.data) return;
      if (typeof initAudio === 'function') initAudio();
      const hid = G.interactHeroId || G.data.activeHero || 'H10';
      const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
      const ev =
        P3.events.find(e => e.heroId === hid && (e.skinId || '') === sid) ||
        P3.events.find(e => e.heroId === hid) ||
        buildDynamicEventForHero(hid, sid);

      if (typeof stopInteractAnim === 'function') stopInteractAnim();
      if (typeof stopHeroVoice === 'function') stopHeroVoice();

      P3.activeEv = ev;
      P3.stepIdx = 0;
      P3.stepProg = 0;
      P3.done = false;
      P3.particles.length = 0;
      P3.trails.length = 0;
      P3.rings.length = 0;
      P3.lastTs = 0;

      const hInfo = typeof getHeroInfo === 'function' ? getHeroInfo(hid) : { name: '女武神' };
      document.getElementById('p3EvTitle').textContent = `✨ ${ev.title}`;
      document.getElementById('p3EvSpeaker').textContent = hInfo.name;
      document.getElementById('p3EvSub').textContent = `「照著發光提示與${hInfo.name}近距離互動吧。」`;
      document.getElementById('p3EvFinishBtn').classList.remove('show');
      document.getElementById('p3EvProgFill').style.width = '0%';

      const hasCg = await checkMedia(ev.cg);
      const fallbackUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(hid, sid) : '';
      const bgUrl = hasCg ? ev.cg : ((window.ART_ASSETS && ART_ASSETS.bgLava) || fallbackUrl);
      const cgEl = document.getElementById('p3EvCg');
      const bgEl = document.getElementById('p3EvBg');
      if (bgEl) bgEl.style.backgroundImage = `url('${bgUrl}')`;
      if (cgEl) {
        cgEl.classList.toggle('portrait-fallback', !hasCg);
        cgEl.src = hasCg ? ev.cg : fallbackUrl;
      }

      document.getElementById('p3EventOverlay').classList.add('open');
      document.body.classList.add('p3-top-toast');
      applyStepFocus();
      if (!P3.rafId) P3.rafId = requestAnimationFrame(fxLoop);
    },

    claimAndClose() {
      const ev = P3.activeEv;
      if (ev && window.G && G.data) {
        const key = `valk_p3_ev_${ev.id}_${getTodayStr()}`;
        let claimedToday = false;
        try { claimedToday = localStorage.getItem(key) === '1'; } catch {}
        const r = ev.reward || { dia: 150, chests: 10, aff: 4 };

        if (typeof window.addHeroAffection === 'function') window.addHeroAffection(ev.heroId, r.aff || 4);
        if (typeof bumpDailyAct === 'function') bumpDailyAct('interact', 1);

        if (!claimedToday) {
          try { localStorage.setItem(key, '1'); } catch {}
          G.data.diamonds = (Number(G.data.diamonds) || 0) + (r.dia || 150);
          G.data.chests = (Number(G.data.chests) || 0) + (r.chests || 10);
          G.dirty = true;
          if (typeof renderAllUI === 'function') renderAllUI(false);
          if (typeof syncCloud === 'function') syncCloud(false);
          if (typeof showToast === 'function') showToast(`💖 特別互動完成！好感+${r.aff || 4}｜💎+${r.dia || 150}｜🔮+${r.chests || 10}箱`);
        } else {
          if (typeof showToast === 'function') showToast(`💖 好感度 +${r.aff || 4}（今日首通獎勵已領取）`);
        }
      }
      this.close();
    },

    close() {
      P3.activeEv = null;
      if (P3.rafId) { cancelAnimationFrame(P3.rafId); P3.rafId = 0; }
      if (typeof stopHeroVoice === 'function') stopHeroVoice();
      const ov = document.getElementById('p3EventOverlay');
      if (ov) ov.classList.remove('open');
      // 回到原本的互動室並恢復待機動畫
      const intModal = document.getElementById('interactModal');
      if (intModal && intModal.classList.contains('open')) {
        if (typeof updateIntTitle === 'function') updateIntTitle();
        if (typeof resumeInteractFromBg === 'function') resumeInteractFromBg();
      } else {
        document.body.classList.remove('p3-top-toast');
      }
    }
  };

  /* ==================== E. 啟動掛載 ==================== */
  function boot() {
    injectStyles();
    injectOverlayDOM();
    loadEvents();

    const wait = setInterval(() => {
      if (window.G && G.ready && G.data) {
        clearInterval(wait);
        if (P3.booted) return;
        P3.booted = true;
        patchNativeInteractRoom();
        ensureSpecialBtn();
      }
    }, 150);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();