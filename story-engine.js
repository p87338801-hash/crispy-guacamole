/* ============================================================================
 * 📖 緋紅女武神 RPG — Phase 2 AVG 劇情 CG 播放器 (story-engine.js)
 * 獨立外掛模組：支援 JSON 劇本、CG 淡入緩動、打字機、自動/跳過、語音同步與首通獎勵
 * 同時順手修正 Phase 1 大廳等級框寬度與十連橫幅縮圖顯示
 * ============================================================================ */
(function () {
  if (window.__P2_STORY_LOADED__) return;
  window.__P2_STORY_LOADED__ = true;

  const FALLBACK_STORIES = [
    {
      id: 'EP1_AWAKEN', chapter: '序章', title: '緋紅聖殿的契約',
      subtitle: '初次與緋紅龍女帝立下戰場誓約', heroId: 'H10',
      cover: 'cg/ep1_cover.jpg', unlockStage: 1,
      reward: { dia: 300, chests: 20, stones: 3 },
      lines: [
        { speaker: '旁白', cg: 'cg/ep1_1.jpg', text: '熔岩與血月交織的聖殿深處，沉睡千年的赤紅龍翼緩緩展開，炙熱的氣浪瞬間點亮了整座長廊。' },
        { speaker: '緋紅龍女帝', heroId: 'H10', cg: 'cg/ep1_1.jpg', voiceKind: 'idle', text: '吾乃緋紅龍女帝。能獨自走到這座王座前，看來你確實有資格成為吾的指揮官。' },
        { speaker: '緋紅龍女帝', heroId: 'H10', cg: 'cg/ep1_2.jpg', voiceKind: 'hand', voiceNum: 1, text: '把手伸過來吧，吾准許你與龍帝十指相扣。從今往後，這片戰場由我們主宰。' }
      ]
    }
  ];

  const P2 = {
    stories: [],
    activeStory: null,
    lineIdx: 0,
    typing: false,
    fullText: '',
    typedLen: 0,
    typeTimer: null,
    autoPlay: false,
    autoTimer: null,
    customAudio: null,
    cgCache: {},
    booted: false
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getClaimedKey() {
    const uid = (window.G && G.data && G.data.uid) || 'local';
    return 'valk_p2_story_done_' + uid;
  }
  function getClaimedMap() {
    try { return JSON.parse(localStorage.getItem(getClaimedKey()) || '{}'); } catch { return {}; }
  }
  function setStoryClaimed(id) {
    const m = getClaimedMap();
    m[id] = true;
    try { localStorage.setItem(getClaimedKey(), JSON.stringify(m)); } catch {}
  }

  async function checkAsset(url) {
    if (!url) return false;
    if (P2.cgCache[url] !== undefined) return P2.cgCache[url];
    if (typeof probeMedia === 'function') {
      const ok = await probeMedia(url);
      P2.cgCache[url] = ok;
      return ok;
    }
    try {
      const r = await fetch(url, { method: 'HEAD' });
      P2.cgCache[url] = r.ok;
      return r.ok;
    } catch {
      P2.cgCache[url] = false;
      return false;
    }
  }

  function getFallbackVisual(heroId, skinId) {
    if (typeof getHeroVisualUrl === 'function') {
      const u = getHeroVisualUrl(heroId || 'H10', skinId || '');
      if (u) return u;
    }
    return (window.HERO_IMG_MAP && (HERO_IMG_MAP[heroId || 'H10'] || HERO_IMG_MAP.H10)) || '';
  }

  /* ==================== 1. 注入樣式（含 Phase 1 兩處微調） ==================== */
  function injectStyles() {
    if (document.getElementById('p2-story-style')) return;
    const style = document.createElement('style');
    style.id = 'p2-story-style';
    style.textContent = `
      /* 順手修正 Phase 1 大數值等級框微溢位 */
      .p1-lv-badge { width: auto !important; min-width: 44px !important; padding: 0 6px !important; }
      .p1-lv-num { font-size: 11px !important; }

      /* --- 劇情章節列表彈窗 --- */
      .p2-list-panel {
        background: linear-gradient(180deg, #161d34 0%, #090d1a 100%);
        padding: 16px 13px 16px; max-height: 86dvh; display: flex; flex-direction: column;
      }
      .p2-list-scroll {
        overflow-y: auto; -webkit-overflow-scrolling: touch;
        display: flex; flex-direction: column; gap: 10px; margin-top: 10px; padding-bottom: 4px;
      }
      .p2-chap-card {
        position: relative; display: flex; align-items: center; gap: 10px;
        background: linear-gradient(135deg, rgba(24, 32, 58, 0.92), rgba(11, 15, 28, 0.96));
        border: 1px solid rgba(245, 208, 118, 0.36); border-radius: 14px;
        padding: 9px 10px; cursor: pointer; transition: transform 0.14s, border-color 0.2s;
      }
      .p2-chap-card:active { transform: scale(0.98); }
      .p2-chap-card.locked { opacity: 0.55; filter: grayscale(0.45); }
      .p2-chap-thumb {
        width: 68px; height: 68px; border-radius: 11px; flex-shrink: 0; overflow: hidden;
        background: radial-gradient(circle, #2a1842, #0b101e);
        border: 1.5px solid rgba(245, 208, 118, 0.55);
      }
      .p2-chap-thumb img { width: 100%; height: 100%; object-fit: cover; object-position: top center; }
      .p2-chap-meta { flex: 1; min-width: 0; }
      .p2-chap-tag {
        display: inline-block; font-size: 9px; font-weight: 900; padding: 1px 6px;
        border-radius: 5px; background: linear-gradient(90deg, #9f1239, #b45309);
        color: #fef3c7; margin-right: 5px;
      }
      .p2-chap-title { font-size: 13.5px; font-weight: 900; color: #fef3c7; vertical-align: middle; }
      .p2-chap-sub { font-size: 10.5px; color: #cbd5e1; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .p2-chap-rew { font-size: 10px; font-weight: 800; color: #7dd3fc; margin-top: 4px; }
      .p2-chap-btn {
        flex-shrink: 0; padding: 7px 11px; border-radius: 99px; border: 1px solid rgba(245, 208, 118, 0.65);
        background: linear-gradient(135deg, #f5d076, #c6923a); color: #1b1206;
        font-size: 11px; font-weight: 900; cursor: pointer;
      }
      .p2-chap-btn.done { background: rgba(30, 41, 59, 0.88); color: #94a3b8; border-color: rgba(148, 163, 184, 0.35); }

      /* --- 滿版 AVG 劇情 CG 播放器 --- */
      #p2AvgOverlay {
        position: fixed; inset: 0; z-index: 140; display: none; justify-content: center;
        background: #04060b;
      }
      #p2AvgOverlay.open { display: flex; }
      .p2-avg-shell {
        position: relative; width: 100%; max-width: 480px; height: 100vh; height: 100dvh;
        overflow: hidden; background: #070a14; cursor: pointer;
        border-left: 1px solid rgba(245, 208, 118, 0.14);
        border-right: 1px solid rgba(245, 208, 118, 0.14);
      }

      /* CG 背景與立繪層 */
      .p2-cg-bg {
        position: absolute; inset: -14px; z-index: 1;
        background-size: cover; background-position: center;
        filter: blur(8px) brightness(0.45); transform: scale(1.08);
      }
      .p2-cg-img {
        position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%;
        object-fit: cover; object-position: center 22%;
        opacity: 0; transition: opacity 0.38s ease;
        animation: p2KenBurns 14s ease-in-out infinite alternate;
      }
      .p2-cg-img.show { opacity: 1; }
      .p2-cg-img.portrait-mode {
        object-fit: contain; object-position: center 72%;
        padding: 46px 10px 140px;
        filter: drop-shadow(0 14px 32px rgba(0, 0, 0, 0.85));
        animation: p2PortraitFloat 4.2s ease-in-out infinite;
      }
      @keyframes p2KenBurns {
        0% { transform: scale(1.0) translate3d(0, 0, 0); }
        100% { transform: scale(1.06) translate3d(0, -10px, 0); }
      }
      @keyframes p2PortraitFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      .p2-cg-vignette {
        position: absolute; inset: 0; z-index: 3; pointer-events: none;
        background: linear-gradient(180deg, rgba(6,8,16,0.55) 0%, transparent 18%, transparent 62%, rgba(6,8,16,0.75) 100%);
      }

      /* 頂部控制列（左上章節 / 右上自動＆跳過） */
      .p2-avg-top {
        position: absolute; top: 0; left: 0; right: 0; z-index: 12;
        padding: calc(env(safe-area-inset-top, 10px) + 10px) 12px 10px;
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        pointer-events: none;
      }
      .p2-avg-chap {
        pointer-events: auto; display: flex; align-items: center; gap: 6px;
        background: rgba(12, 16, 28, 0.72); backdrop-filter: blur(8px);
        border: 1px solid rgba(245, 208, 118, 0.35); border-radius: 99px;
        padding: 4px 10px; font-size: 10.5px; font-weight: 800; color: #fef3c7;
        max-width: 54%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .p2-avg-ctrls { pointer-events: auto; display: flex; gap: 6px; flex-shrink: 0; }
      .p2-ctrl-btn {
        background: rgba(12, 16, 28, 0.78); backdrop-filter: blur(8px);
        border: 1px solid rgba(245, 208, 118, 0.42); border-radius: 8px;
        color: #f8fafc; font-size: 11px; font-weight: 800; padding: 5px 10px;
        display: flex; align-items: center; gap: 4px; cursor: pointer;
        transition: all 0.16s;
      }
      .p2-ctrl-btn.active {
        background: linear-gradient(135deg, #f5d076, #c6923a);
        border-color: #fffbeb; color: #241605;
      }

      /* 底部象牙金框對話盒（還原商業 AVG 質感） */
      .p2-dialog-wrap {
        position: absolute; left: 12px; right: 12px;
        bottom: calc(env(safe-area-inset-bottom, 12px) + 14px);
        z-index: 12; pointer-events: none;
      }
      .p2-speaker-tag {
        display: inline-block; margin-left: 12px; margin-bottom: -10px; position: relative; z-index: 3;
        min-width: 88px; text-align: center; padding: 4px 16px; border-radius: 99px;
        background: linear-gradient(90deg, #c69958 0%, #e6c68b 50%, #c69958 100%);
        border: 1.5px solid #fffbeb; color: #2c1b09;
        font-size: 12.5px; font-weight: 900; letter-spacing: 1px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      }
      .p2-dialog-box {
        position: relative; z-index: 2; min-height: 112px;
        padding: 20px 16px 22px; border-radius: 16px;
        background: linear-gradient(180deg, rgba(255, 252, 245, 0.90) 0%, rgba(247, 241, 229, 0.94) 100%);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1.5px solid rgba(212, 175, 106, 0.85);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6), inset 0 0 0 2px rgba(255, 255, 255, 0.45);
      }
      .p2-dialog-txt {
        font-size: 14px; font-weight: 700; color: #2b2118; line-height: 1.65;
        letter-spacing: 0.3px; word-break: break-word;
      }
      .p2-next-gem {
        position: absolute; right: 14px; bottom: 8px;
        font-size: 14px; color: #c6923a; opacity: 0;
        animation: p2GemBob 0.9s ease-in-out infinite;
      }
      .p2-next-gem.show { opacity: 1; }
      @keyframes p2GemBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(4px); } }
      .p2-prog-dots {
        position: absolute; left: 16px; bottom: 7px; font-size: 9.5px;
        font-weight: 800; color: #9c7b4b;
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 2. 注入 DOM 與大廳按鈕 ==================== */
  function injectDOM() {
    if (!document.getElementById('p2StoryListModal')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal p1-modal" id="p2StoryListModal" onclick="if(event.target===this)closeModals()">
          <div class="p1-panel p2-list-panel">
            <button class="p1-x" onclick="closeModals()">✕</button>
            <div style="text-align:center;">
              <div class="p1-gold-title" style="font-size:20px;">📖 女武神記憶回廊</div>
              <div style="font-size:10.5px;color:#fde68a;margin-top:2px;">首次閱讀章節劇情可領取鑽石與秘寶裝備箱</div>
            </div>
            <div class="p2-list-scroll" id="p2StoryListBody"></div>
          </div>
        </div>

        <div id="p2AvgOverlay">
          <div class="p2-avg-shell" id="p2AvgStage">
            <div class="p2-cg-bg" id="p2CgBg"></div>
            <img class="p2-cg-img" id="p2CgImg" src="" alt="" />
            <div class="p2-cg-vignette"></div>

            <div class="p2-avg-top">
              <div class="p2-avg-chap" onclick="event.stopPropagation();P2Story.closePlayer()">◀ <span id="p2AvgChapName">序章</span></div>
              <div class="p2-avg-ctrls">
                <button class="p2-ctrl-btn" id="p2AutoBtn" onclick="event.stopPropagation();P2Story.toggleAuto()">自動 ↻</button>
                <button class="p2-ctrl-btn" onclick="event.stopPropagation();P2Story.skipStory()">跳過 ⏭</button>
              </div>
            </div>

            <div class="p2-dialog-wrap">
              <div class="p2-speaker-tag" id="p2Speaker">旁白</div>
              <div class="p2-dialog-box">
                <div class="p2-dialog-txt" id="p2DialogTxt"></div>
                <div class="p2-prog-dots" id="p2ProgTxt">1 / 1</div>
                <div class="p2-next-gem" id="p2NextGem">❖</div>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(wrap);

      document.getElementById('p2AvgStage').addEventListener('click', () => P2Story.onStageTap());
    }

    // 在 Phase 1 大廳右側欄插入「📖 劇情」按鈕
    const rightCol = document.querySelector('#p1Lobby .p1-right-col');
    if (rightCol && !document.getElementById('p2LobbyStoryBtn')) {
      const btn = document.createElement('button');
      btn.id = 'p2LobbyStoryBtn';
      btn.className = 'p1-rbtn';
      btn.style.borderColor = 'rgba(245, 208, 118, 0.7)';
      btn.innerHTML = `<span class="ri">📖</span><span class="rl">劇情</span><span class="red-dot" id="p2DotStory"></span>`;
      btn.onclick = () => P2Story.openList();
      const interactBtn = rightCol.querySelector('.p1-rbtn.pink');
      if (interactBtn) rightCol.insertBefore(btn, interactBtn);
      else rightCol.appendChild(btn);
    }

    // 順手補上 Phase 1 左上「女武神十連」橫幅縮圖（修正原本 src="" 判斷）
    const miniImg = document.getElementById('p1MiniGachaImg');
    if (miniImg && !miniImg.getAttribute('src') && window.HERO_IMG_MAP) {
      miniImg.src = HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9 || '';
    }
  }

  /* ==================== 3. 讀取 JSON 劇本與紅點更新 ==================== */
  async function loadStories() {
    try {
      const res = await fetch('data/stories.json', { cache: 'no-cache' });
      if (res.ok) {
        const arr = await res.json();
        if (Array.isArray(arr) && arr.length) {
          P2.stories = arr;
          updateStoryRedDot();
          return;
        }
      }
    } catch {}
    P2.stories = FALLBACK_STORIES;
    updateStoryRedDot();
  }

  function updateStoryRedDot() {
    const dot = document.getElementById('p2DotStory');
    if (!dot || !window.G || !G.data) return;
    const claimed = getClaimedMap();
    const curStage = Number(G.data.stage) || 1;
    const hasNew = P2.stories.some(st => curStage >= (st.unlockStage || 1) && !claimed[st.id]);
    dot.classList.toggle('show', hasNew);
  }

  function renderStoryList() {
    const box = document.getElementById('p2StoryListBody');
    if (!box) return;
    const claimed = getClaimedMap();
    const curStage = (window.G && G.data && Number(G.data.stage)) || 1;

    box.innerHTML = P2.stories.map((st, i) => {
      const unlocked = curStage >= (st.unlockStage || 1);
      const done = !!claimed[st.id];
      const fallbackThumb = getFallbackVisual(st.heroId, st.skinId);
      const thumbSrc = (P2.cgCache[st.cover] === true) ? st.cover : fallbackThumb;
      const r = st.reward || {};
      const rewTxt = done
        ? '✅ 首通獎勵已領取（可隨時重溫）'
        : `🎁 首通獎勵：💎+${r.dia || 0}｜🔮+${r.chests || 0}箱｜💠+${r.stones || 0}`;

      return `
        <div class="p2-chap-card ${unlocked ? '' : 'locked'}" onclick="P2Story.playByIndex(${i})">
          <div class="p2-chap-thumb"><img id="p2Thumb_${i}" src="${esc(thumbSrc)}" alt=""></div>
          <div class="p2-chap-meta">
            <div><span class="p2-chap-tag">${esc(st.chapter || '劇情')}</span><span class="p2-chap-title">${esc(st.title)}</span></div>
            <div class="p2-chap-sub">${esc(st.subtitle || '')}</div>
            <div class="p2-chap-rew">${unlocked ? rewTxt : `🔒 推進至第 ${st.unlockStage} 關解鎖`}</div>
          </div>
          <button class="p2-chap-btn ${done ? 'done' : ''}">${unlocked ? (done ? '重溫' : '播放') : '未解鎖'}</button>
        </div>`;
    }).join('');

    // 非同步升級為真實 CG 封面圖（若已透過流水線抓入 cg/）
    P2.stories.forEach(async (st, i) => {
      if (st.cover && await checkAsset(st.cover)) {
        const im = document.getElementById('p2Thumb_' + i);
        if (im) im.src = st.cover;
      }
    });
  }

  /* ==================== 4. AVG 播放核心 ==================== */
  function stopStoryVoice() {
    clearTimeout(P2.autoTimer);
    if (P2.customAudio) {
      P2.customAudio.onended = null;
      try { P2.customAudio.pause(); P2.customAudio.currentTime = 0; } catch {}
    }
    if (typeof stopHeroVoice === 'function') stopHeroVoice();
  }

  function clearTypeTimer() {
    if (P2.typeTimer) { clearInterval(P2.typeTimer); P2.typeTimer = null; }
  }

  function scheduleAutoNext(delayMs) {
    clearTimeout(P2.autoTimer);
    if (!P2.autoPlay || !P2.activeStory) return;
    P2.autoTimer = setTimeout(() => {
      if (P2.autoPlay && P2.activeStory && !P2.typing) P2Story.nextLine();
    }, delayMs);
  }

  async function playLineVoice(line, story) {
    stopStoryVoice();
    const onDone = () => { if (P2.autoPlay && !P2.typing) scheduleAutoNext(900); };

    if (line.voice && await checkAsset(line.voice)) {
      if (!P2.customAudio) P2.customAudio = new Audio();
      P2.customAudio.src = line.voice;
      P2.customAudio.volume = 0.85;
      P2.customAudio.onended = onDone;
      P2.customAudio.play().catch(() => {});
      return true;
    }

    if (line.voiceKind && typeof speakHeroLine === 'function') {
      const hid = line.heroId || story.heroId || 'H10';
      const sid = line.skinId !== undefined ? line.skinId : (story.skinId || '');
      speakHeroLine(hid, line.text, line.voiceKind, line.voiceNum || 0, sid, onDone);
      return true;
    }
    return false;
  }

  async function renderLine() {
    const st = P2.activeStory;
    if (!st || !st.lines || P2.lineIdx >= st.lines.length) {
      finishStory();
      return;
    }
    const line = st.lines[P2.lineIdx];
    const cgImg = document.getElementById('p2CgImg');
    const cgBg = document.getElementById('p2CgBg');
    const spkEl = document.getElementById('p2Speaker');
    const txtEl = document.getElementById('p2DialogTxt');
    const progEl = document.getElementById('p2ProgTxt');
    const gemEl = document.getElementById('p2NextGem');

    if (spkEl) spkEl.textContent = line.speaker || '旁白';
    if (progEl) progEl.textContent = `${P2.lineIdx + 1} / ${st.lines.length}`;
    if (gemEl) gemEl.classList.remove('show');

    // 解析背景與 CG（有真實 cg/ 圖就滿版鋪滿，否則顯示高質感立繪＋景深背景）
    const hasRealCg = line.cg ? await checkAsset(line.cg) : false;
    if (!P2.activeStory) return;

    const bgFallback = (window.ART_ASSETS && ART_ASSETS.bgLava) || '';
    const portraitUrl = getFallbackVisual(line.heroId || st.heroId, line.skinId !== undefined ? line.skinId : st.skinId);
    const targetSrc = hasRealCg ? line.cg : portraitUrl;

    if (cgBg) cgBg.style.backgroundImage = `url('${hasRealCg ? line.cg : bgFallback}')`;
    if (cgImg && cgImg.getAttribute('data-src') !== targetSrc) {
      cgImg.classList.remove('show');
      cgImg.classList.toggle('portrait-mode', !hasRealCg);
      cgImg.setAttribute('data-src', targetSrc);
      cgImg.src = targetSrc;
      requestAnimationFrame(() => cgImg.classList.add('show'));
    } else if (cgImg) {
      cgImg.classList.add('show');
    }

    // 播放對應語音
    const hasVoice = await playLineVoice(line, st);

    // 啟動打字機逐字特效
    clearTypeTimer();
    P2.fullText = String(line.text || '');
    P2.typedLen = 0;
    P2.typing = true;
    if (txtEl) txtEl.textContent = '';

    P2.typeTimer = setInterval(() => {
      P2.typedLen++;
      if (txtEl) txtEl.textContent = P2.fullText.slice(0, P2.typedLen);
      if (P2.typedLen >= P2.fullText.length) {
        clearTypeTimer();
        P2.typing = false;
        if (gemEl) gemEl.classList.add('show');
        if (P2.autoPlay && !hasVoice) {
          scheduleAutoNext(Math.max(1500, P2.fullText.length * 75));
        }
      }
    }, 32);
  }

  function finishStory() {
    const st = P2.activeStory;
    P2Story.closePlayer();
    if (!st) return;

    const claimed = getClaimedMap();
    if (!claimed[st.id] && st.reward && window.G && G.data) {
      setStoryClaimed(st.id);
      const r = st.reward;
      G.data.diamonds = (Number(G.data.diamonds) || 0) + (Number(r.dia) || 0);
      G.data.chests = (Number(G.data.chests) || 0) + (Number(r.chests) || 0);
      G.data.awakeningStones = (Number(G.data.awakeningStones) || 0) + (Number(r.stones) || 0);
      G.dirty = true;
      if (typeof playSfx === 'function') playSfx('lvup');
      if (typeof renderAllUI === 'function') renderAllUI(false);
      if (typeof showToast === 'function') {
        showToast(`📖 完成【${st.title}】！💎+${r.dia || 0}｜🔮+${r.chests || 0}箱｜💠+${r.stones || 0}`);
      }
      if (typeof syncCloud === 'function') syncCloud(false);
    } else if (typeof showToast === 'function') {
      showToast(`📖 劇情【${st.title}】播放完畢`);
    }
    updateStoryRedDot();
  }

  /* ==================== 5. 對外操作介面 ==================== */
  window.P2Story = {
    openList() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderStoryList();
      const m = document.getElementById('p2StoryListModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    playByIndex(idx) {
      const st = P2.stories[idx];
      if (!st) return;
      const curStage = (window.G && G.data && Number(G.data.stage)) || 1;
      if (curStage < (st.unlockStage || 1)) {
        if (typeof showToast === 'function') showToast(`🔒 需推進至第 ${st.unlockStage} 關解鎖此章節`);
        return;
      }
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      P2.activeStory = st;
      P2.lineIdx = 0;
      P2.autoPlay = false;
      const ab = document.getElementById('p2AutoBtn');
      if (ab) ab.classList.remove('active');
      const cn = document.getElementById('p2AvgChapName');
      if (cn) cn.textContent = `${st.chapter || '劇情'}・${st.title}`;
      const ov = document.getElementById('p2AvgOverlay');
      if (ov) ov.classList.add('open');
      if (window.G) G.modalOpen = true;
      renderLine();
    },
    onStageTap() {
      if (!P2.activeStory) return;
      if (P2.typing) {
        clearTypeTimer();
        P2.typing = false;
        const txtEl = document.getElementById('p2DialogTxt');
        const gemEl = document.getElementById('p2NextGem');
        if (txtEl) txtEl.textContent = P2.fullText;
        if (gemEl) gemEl.classList.add('show');
        return;
      }
      if (typeof playSfx === 'function') playSfx('flip');
      this.nextLine();
    },
    nextLine() {
      clearTimeout(P2.autoTimer);
      P2.lineIdx++;
      renderLine();
    },
    toggleAuto() {
      P2.autoPlay = !P2.autoPlay;
      const ab = document.getElementById('p2AutoBtn');
      if (ab) ab.classList.toggle('active', P2.autoPlay);
      if (P2.autoPlay && !P2.typing) scheduleAutoNext(900);
      else clearTimeout(P2.autoTimer);
    },
    skipStory() {
      if (!P2.activeStory) return;
      finishStory();
    },
    closePlayer() {
      clearTypeTimer();
      stopStoryVoice();
      P2.activeStory = null;
      P2.typing = false;
      P2.autoPlay = false;
      const ov = document.getElementById('p2AvgOverlay');
      if (ov) ov.classList.remove('open');
      if (window.G) G.modalOpen = false;
    }
  };

  /* ==================== 6. 啟動掛載 ==================== */
  function boot() {
    injectStyles();
    const wait = setInterval(() => {
      if (window.G && G.ready && G.data && document.getElementById('p1Lobby')) {
        clearInterval(wait);
        if (P2.booted) return;
        P2.booted = true;
        injectDOM();
        loadStories();
        setInterval(updateStoryRedDot, 2000);
      }
    }, 200);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && P2.activeStory) stopStoryVoice();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();