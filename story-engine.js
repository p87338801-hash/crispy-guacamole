/* ============================================================================
 * 📖 緋紅女武神 RPG — Phase 2 AVG 劇情 CG 播放器 V2 電影暗金版 (story-engine.js)
 * 升級：雙層無縫 CG 轉場、黑曜鎏金對話盒、旁白電影字幕、對話回顧、純賞隱藏介面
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
    uiHidden: false,
    logOpen: false,
    history: [],
    customAudio: null,
    cgCache: {},
    activeSlot: 0,
    curSrc: '',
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

  /* ==================== 1. 注入暗黑鎏金電影級樣式 ==================== */
  function injectStyles() {
    if (document.getElementById('p2-story-style')) return;
    const style = document.createElement('style');
    style.id = 'p2-story-style';
    style.textContent = `
      /* 順手確保 Phase 1 等級框不溢位 */
      .p1-lv-badge { width: auto !important; min-width: 44px !important; padding: 0 6px !important; }
      .p1-lv-num { font-size: 11px !important; }

      /* --- 章節列表：電影海報卡片風 --- */
      .p2-list-panel {
        background: radial-gradient(circle at 50% 0%, #24193a 0%, #0d1222 52%, #070a14 100%);
        padding: 16px 13px 16px; max-height: 86dvh; display: flex; flex-direction: column;
      }
      .p2-list-head { text-align: center; padding-bottom: 10px; border-bottom: 1px solid rgba(245, 208, 118, 0.22); }
      .p2-list-scroll {
        overflow-y: auto; -webkit-overflow-scrolling: touch;
        display: flex; flex-direction: column; gap: 11px; margin-top: 11px; padding-bottom: 6px;
      }
      .p2-poster {
        position: relative; height: 118px; border-radius: 15px; overflow: hidden; cursor: pointer;
        border: 1px solid rgba(245, 208, 118, 0.42);
        background: #090d1a;
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.58);
        transition: transform 0.16s ease, border-color 0.2s ease;
      }
      .p2-poster:active { transform: scale(0.98); }
      .p2-poster.locked { opacity: 0.52; filter: grayscale(0.55); border-color: rgba(148, 163, 184, 0.28); }
      .p2-poster-bg {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: center 20%;
        filter: brightness(0.62) saturate(1.12);
        transition: transform 0.4s ease;
      }
      .p2-poster-bg.portrait { object-position: 86% 14%; transform: scale(1.15); }
      .p2-poster-shade {
        position: absolute; inset: 0;
        background: linear-gradient(95deg, rgba(6, 9, 19, 0.94) 0%, rgba(10, 14, 28, 0.82) 52%, rgba(10, 14, 28, 0.24) 100%);
      }
      .p2-poster-body {
        position: relative; z-index: 2; height: 100%; padding: 11px 13px;
        display: flex; flex-direction: column; justify-content: space-between;
      }
      .p2-poster-top { display: flex; align-items: center; gap: 6px; }
      .p2-chap-pill {
        font-size: 9px; font-weight: 900; padding: 2px 7px; border-radius: 5px;
        background: linear-gradient(90deg, #9f1239, #b45309); color: #fef3c7;
        border: 1px solid rgba(245, 208, 118, 0.48); letter-spacing: 0.5px;
      }
      .p2-poster-state {
        margin-left: auto; font-size: 9.5px; font-weight: 900; padding: 2px 8px; border-radius: 99px;
      }
      .p2-poster-state.play { background: linear-gradient(90deg, #f5d076, #d97706); color: #1f1305; }
      .p2-poster-state.done { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.5); }
      .p2-poster-state.lock { background: rgba(30, 41, 59, 0.85); color: #94a3b8; }
      .p2-poster-title { font-size: 15.5px; font-weight: 900; color: #fffbeb; text-shadow: 0 2px 8px #000; }
      .p2-poster-sub { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; max-width: 78%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .p2-poster-rew { font-size: 10px; font-weight: 800; color: #7dd3fc; }

      /* --- 滿版暗金電影 AVG 播放器 --- */
      #p2AvgOverlay {
        position: fixed; inset: 0; z-index: 142; display: none; justify-content: center;
        background: #03050a;
      }
      #p2AvgOverlay.open { display: flex; }
      .p2-avg-shell {
        position: relative; width: 100%; max-width: 480px; height: 100vh; height: 100dvh;
        overflow: hidden; background: #050811; cursor: pointer;
        border-left: 1px solid rgba(245, 208, 118, 0.16);
        border-right: 1px solid rgba(245, 208, 118, 0.16);
      }

      /* 雙層無縫 CG / 立繪舞台 */
      .p2-cg-bg {
        position: absolute; inset: -16px; z-index: 1;
        background-size: cover; background-position: center;
        filter: blur(14px) brightness(0.38) saturate(1.15); transform: scale(1.1);
        transition: background-image 0.5s ease;
      }
      .p2-cg-slot {
        position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%;
        object-fit: cover; object-position: center 20%;
        opacity: 0; transition: opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1), filter 0.35s ease;
        pointer-events: none;
      }
      .p2-cg-slot.active { opacity: 1; animation: p2KenBurns 16s ease-in-out infinite alternate; }
      .p2-cg-slot.portrait-mode {
        object-fit: contain; object-position: center 84%;
        padding: 40px 6px 128px;
        filter: drop-shadow(0 16px 36px rgba(0, 0, 0, 0.9));
      }
      .p2-cg-slot.portrait-mode.active { animation: p2PortraitBreath 4.2s ease-in-out infinite; }
      .p2-cg-slot.dimmed { filter: brightness(0.66) saturate(0.85) drop-shadow(0 14px 32px rgba(0, 0, 0, 0.9)); }
      @keyframes p2KenBurns {
        0% { transform: scale(1.0) translate3d(0, 0, 0); }
        100% { transform: scale(1.07) translate3d(0, -10px, 0); }
      }
      @keyframes p2PortraitBreath {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-5px) scale(1.012); }
      }

      /* 電影上下漸層暗幕與漂浮微光 */
      .p2-cinema-vignette {
        position: absolute; inset: 0; z-index: 4; pointer-events: none;
        background:
          radial-gradient(circle at 50% 38%, rgba(245, 208, 118, 0.08) 0%, transparent 52%, rgba(4, 6, 14, 0.72) 100%),
          linear-gradient(180deg, rgba(4, 6, 14, 0.82) 0%, transparent 18%, transparent 56%, rgba(4, 6, 14, 0.96) 100%);
      }

      /* 頂部電影控制列 */
      .p2-avg-top {
        position: absolute; top: 0; left: 0; right: 0; z-index: 14;
        padding: calc(env(safe-area-inset-top, 10px) + 10px) 12px 10px;
        display: flex; justify-content: space-between; align-items: center; gap: 6px;
        pointer-events: none; transition: opacity 0.25s ease, transform 0.25s ease;
      }
      .p2-avg-chap {
        pointer-events: auto; display: flex; align-items: center; gap: 5px;
        background: rgba(10, 14, 28, 0.76); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.36); border-radius: 99px;
        padding: 5px 11px; font-size: 10.5px; font-weight: 800; color: #fef3c7;
        max-width: 44%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .p2-avg-ctrls { pointer-events: auto; display: flex; gap: 5px; flex-shrink: 0; }
      .p2-ctrl-btn {
        background: rgba(10, 14, 28, 0.78); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.36); border-radius: 9px;
        color: #f1f5f9; font-size: 10.5px; font-weight: 800; padding: 5px 8px;
        display: flex; align-items: center; gap: 3px; cursor: pointer;
        transition: all 0.16s ease;
      }
      .p2-ctrl-btn.active {
        background: linear-gradient(135deg, #f5d076, #c6923a);
        border-color: #fffbeb; color: #1e1204;
      }

      /* 隱藏介面模式 */
      .p2-avg-shell.ui-hidden .p2-avg-top,
      .p2-avg-shell.ui-hidden .p2-dialog-wrap { opacity: 0; pointer-events: none; transform: translateY(10px); }
      .p2-restore-hint {
        position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 15;
        background: rgba(8, 12, 24, 0.72); border: 1px solid rgba(245, 208, 118, 0.35);
        color: #fef3c7; font-size: 10.5px; font-weight: 700; padding: 4px 12px; border-radius: 99px;
        opacity: 0; pointer-events: none; transition: opacity 0.25s;
      }
      .p2-avg-shell.ui-hidden .p2-restore-hint { opacity: 0.85; }

      /* 底部黑曜鎏金琉璃對話盒 */
      .p2-dialog-wrap {
        position: absolute; left: 12px; right: 12px;
        bottom: calc(env(safe-area-inset-bottom, 12px) + 14px);
        z-index: 14; pointer-events: none;
        transition: opacity 0.25s ease, transform 0.25s ease;
      }
      .p2-name-row {
        display: flex; align-items: center; gap: 8px; margin-left: 10px; margin-bottom: -1px;
        position: relative; z-index: 3;
      }
      .p2-speaker-plate {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 5px 15px 5px 12px; border-radius: 12px 12px 0 0;
        background: linear-gradient(135deg, rgba(136, 19, 55, 0.94), rgba(30, 22, 52, 0.96));
        border: 1px solid rgba(245, 208, 118, 0.78); border-bottom: none;
        color: #fef3c7; font-size: 12.5px; font-weight: 900; letter-spacing: 1px;
        box-shadow: 0 -4px 16px rgba(225, 29, 72, 0.28);
      }
      .p2-speaker-dot {
        width: 6px; height: 6px; border-radius: 50%; background: #f5d076;
        box-shadow: 0 0 8px #f5d076;
      }
      .p2-dialog-box {
        position: relative; z-index: 2; min-height: 122px;
        padding: 16px 16px 26px; border-radius: 0 16px 16px 16px;
        background: linear-gradient(180deg, rgba(14, 19, 36, 0.88) 0%, rgba(7, 10, 20, 0.95) 100%);
        backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(245, 208, 118, 0.56);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255, 251, 235, 0.14);
        transition: all 0.25s ease;
      }
      /* 四隅鎏金微光角線 */
      .p2-dialog-box::before, .p2-dialog-box::after {
        content: ''; position: absolute; width: 14px; height: 14px; pointer-events: none;
        border-color: #f5d076; border-style: solid; opacity: 0.75;
      }
      .p2-dialog-box::before { top: 5px; right: 5px; border-width: 1.5px 1.5px 0 0; border-radius: 0 10px 0 0; }
      .p2-dialog-box::after { bottom: 5px; left: 5px; border-width: 0 0 1.5px 1.5px; border-radius: 0 0 0 10px; }

      /* 旁白模式：無名牌＋居中電影字幕質感 */
      .p2-dialog-wrap.narration .p2-name-row { display: none; }
      .p2-dialog-wrap.narration .p2-dialog-box {
        border-radius: 16px; text-align: center; min-height: 108px;
        background: linear-gradient(180deg, rgba(8, 11, 22, 0.78) 0%, rgba(5, 7, 15, 0.92) 100%);
        border-color: rgba(245, 208, 118, 0.34);
      }
      .p2-dialog-wrap.narration .p2-dialog-txt { color: #e2e8f0; font-style: italic; }

      .p2-dialog-txt {
        font-size: 14px; font-weight: 600; color: #fef3c7; line-height: 1.72;
        letter-spacing: 0.4px; word-break: break-word;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
      }
      .p2-prog-bar {
        position: absolute; left: 16px; right: 44px; bottom: 10px; height: 3px;
        border-radius: 99px; background: rgba(255, 255, 255, 0.12); overflow: hidden;
      }
      .p2-prog-fill {
        height: 100%; width: 0%;
        background: linear-gradient(90deg, #e11d48, #f5d076);
        transition: width 0.25s ease;
      }
      .p2-next-gem {
        position: absolute; right: 14px; bottom: 7px;
        font-size: 13px; color: #f5d076; opacity: 0;
        text-shadow: 0 0 10px rgba(245, 208, 118, 0.9);
        animation: p2GemBob 0.9s ease-in-out infinite;
      }
      .p2-next-gem.show { opacity: 1; }
      @keyframes p2GemBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(4px); } }

      /* 對話回顧抽屜 */
      #p2LogDrawer {
        position: absolute; inset: 0; z-index: 20; display: none; flex-direction: column;
        background: rgba(5, 8, 17, 0.94); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
        padding: calc(env(safe-area-inset-top, 10px) + 12px) 14px 20px;
      }
      #p2LogDrawer.open { display: flex; }
      .p2-log-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
      .p2-log-item {
        background: rgba(16, 22, 42, 0.85); border: 1px solid rgba(245, 208, 118, 0.22);
        border-radius: 12px; padding: 9px 12px;
      }
      .p2-log-spk { font-size: 11px; font-weight: 900; color: #f5d076; margin-bottom: 3px; }
      .p2-log-txt { font-size: 12.5px; color: #e2e8f0; line-height: 1.55; }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 2. 注入 DOM 與大廳入口 ==================== */
  function injectDOM() {
    if (!document.getElementById('p2StoryListModal')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal p1-modal" id="p2StoryListModal" onclick="if(event.target===this)closeModals()">
          <div class="p1-panel p2-list-panel">
            <button class="p1-x" onclick="closeModals()">✕</button>
            <div class="p2-list-head">
              <div class="p1-gold-title" style="font-size:21px;">✦ 女武神記憶回廊 ✦</div>
              <div style="font-size:10.5px;color:#cbd5e1;margin-top:3px;">解鎖專屬劇情 CG 與語音・首通贈鑽石與秘寶箱</div>
            </div>
            <div class="p2-list-scroll" id="p2StoryListBody"></div>
          </div>
        </div>

        <div id="p2AvgOverlay">
          <div class="p2-avg-shell" id="p2AvgStage">
            <div class="p2-cg-bg" id="p2CgBg"></div>
            <img class="p2-cg-slot" id="p2Cg0" src="" alt="" />
            <img class="p2-cg-slot" id="p2Cg1" src="" alt="" />
            <div class="p2-cinema-vignette"></div>

            <div class="p2-avg-top">
              <div class="p2-avg-chap" onclick="event.stopPropagation();P2Story.closePlayer()">◀ <span id="p2AvgChapName">序章</span></div>
              <div class="p2-avg-ctrls">
                <button class="p2-ctrl-btn" onclick="event.stopPropagation();P2Story.toggleLog()">📜</button>
                <button class="p2-ctrl-btn" onclick="event.stopPropagation();P2Story.toggleHideUI()">👁️</button>
                <button class="p2-ctrl-btn" id="p2AutoBtn" onclick="event.stopPropagation();P2Story.toggleAuto()">自動</button>
                <button class="p2-ctrl-btn" onclick="event.stopPropagation();P2Story.skipStory()">跳過 ⏭</button>
              </div>
            </div>

            <div class="p2-dialog-wrap" id="p2DialogWrap">
              <div class="p2-name-row">
                <div class="p2-speaker-plate"><span class="p2-speaker-dot"></span><span id="p2Speaker">緋紅龍女帝</span></div>
              </div>
              <div class="p2-dialog-box">
                <div class="p2-dialog-txt" id="p2DialogTxt"></div>
                <div class="p2-prog-bar"><div class="p2-prog-fill" id="p2ProgFill"></div></div>
                <div class="p2-next-gem" id="p2NextGem">✦</div>
              </div>
            </div>

            <div class="p2-restore-hint">輕觸螢幕任意處恢復介面</div>

            <div id="p2LogDrawer" onclick="event.stopPropagation()">
              <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(245,208,118,0.28);padding-bottom:8px;">
                <span style="font-size:14px;font-weight:900;color:#fef3c7;">📜 劇情對話回顧</span>
                <button class="p2-ctrl-btn" onclick="P2Story.toggleLog(false)">✕ 返回劇情</button>
              </div>
              <div class="p2-log-list" id="p2LogList"></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(wrap);
      document.getElementById('p2AvgStage').addEventListener('click', () => P2Story.onStageTap());
    }

    const rightCol = document.querySelector('#p1Lobby .p1-right-col');
    if (rightCol && !document.getElementById('p2LobbyStoryBtn')) {
      const btn = document.createElement('button');
      btn.id = 'p2LobbyStoryBtn';
      btn.className = 'p1-rbtn';
      btn.style.borderColor = 'rgba(245, 208, 118, 0.72)';
      btn.innerHTML = `<span class="ri">📖</span><span class="rl">劇情</span><span class="red-dot" id="p2DotStory"></span>`;
      btn.onclick = () => P2Story.openList();
      const interactBtn = rightCol.querySelector('.p1-rbtn.pink');
      if (interactBtn) rightCol.insertBefore(btn, interactBtn);
      else rightCol.appendChild(btn);
    }

    // 補回 Phase 1 左上「女武神十連」橫幅縮圖
    const miniImg = document.getElementById('p1MiniGachaImg');
    if (miniImg && !miniImg.getAttribute('src') && window.HERO_IMG_MAP) {
      miniImg.src = HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9 || '';
    }
  }

  /* ==================== 3. 讀取劇本與渲染海報選單 ==================== */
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
      const hasCover = P2.cgCache[st.cover] === true;
      const thumbSrc = hasCover ? st.cover : getFallbackVisual(st.heroId, st.skinId);
      const r = st.reward || {};
      const stateCls = !unlocked ? 'lock' : (done ? 'done' : 'play');
      const stateTxt = !unlocked ? `🔒 第${st.unlockStage}關` : (done ? '✓ 已閱・重溫' : '▶ 開始播放');
      const rewTxt = done
        ? '✦ 已領取首通豪禮'
        : `🎁 首通：💎+${r.dia || 0}｜🔮+${r.chests || 0}箱｜💠+${r.stones || 0}`;

      return `
        <div class="p2-poster ${unlocked ? '' : 'locked'}" onclick="P2Story.playByIndex(${i})">
          <img class="p2-poster-bg ${hasCover ? '' : 'portrait'}" id="p2Thumb_${i}" src="${esc(thumbSrc)}" alt="">
          <div class="p2-poster-shade"></div>
          <div class="p2-poster-body">
            <div class="p2-poster-top">
              <span class="p2-chap-pill">${esc(st.chapter || '劇情')}</span>
              <span class="p2-poster-state ${stateCls}">${stateTxt}</span>
            </div>
            <div>
              <div class="p2-poster-title">${esc(st.title)}</div>
              <div class="p2-poster-sub">${esc(st.subtitle || '')}</div>
            </div>
            <div class="p2-poster-rew">${rewTxt}</div>
          </div>
        </div>`;
    }).join('');

    P2.stories.forEach(async (st, i) => {
      if (st.cover && await checkAsset(st.cover)) {
        const im = document.getElementById('p2Thumb_' + i);
        if (im) { im.src = st.cover; im.classList.remove('portrait'); }
      }
    });
  }

  /* ==================== 4. 雙層無縫轉場與播放核心 ==================== */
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
    if (!P2.autoPlay || !P2.activeStory || P2.logOpen) return;
    P2.autoTimer = setTimeout(() => {
      if (P2.autoPlay && P2.activeStory && !P2.typing && !P2.logOpen) P2Story.nextLine();
    }, delayMs);
  }

  async function playLineVoice(line, story) {
    stopStoryVoice();
    const onDone = () => { if (P2.autoPlay && !P2.typing) scheduleAutoNext(850); };

    if (line.voice && await checkAsset(line.voice)) {
      if (!P2.customAudio) P2.customAudio = new Audio();
      P2.customAudio.src = line.voice;
      P2.customAudio.volume = 0.88;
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

  function crossfadeVisual(targetSrc, isPortrait, isNarration, bgUrl) {
    const cgBg = document.getElementById('p2CgBg');
    if (cgBg && bgUrl) cgBg.style.backgroundImage = `url('${bgUrl}')`;

    const curImg = document.getElementById('p2Cg' + P2.activeSlot);
    if (P2.curSrc === targetSrc && curImg) {
      curImg.classList.toggle('dimmed', isNarration && isPortrait);
      return;
    }

    const nextSlot = P2.activeSlot === 0 ? 1 : 0;
    const nextImg = document.getElementById('p2Cg' + nextSlot);
    if (!nextImg) return;

    P2.curSrc = targetSrc;
    P2.activeSlot = nextSlot;
    nextImg.classList.remove('active');
    nextImg.classList.toggle('portrait-mode', isPortrait);
    nextImg.classList.toggle('dimmed', isNarration && isPortrait);
    nextImg.src = targetSrc;

    requestAnimationFrame(() => {
      nextImg.classList.add('active');
      if (curImg) curImg.classList.remove('active');
    });
  }

  async function renderLine() {
    const st = P2.activeStory;
    if (!st || !st.lines || P2.lineIdx >= st.lines.length) {
      finishStory();
      return;
    }
    const line = st.lines[P2.lineIdx];
    const speaker = line.speaker || '旁白';
    const isNarration = speaker === '旁白';

    if (P2.history.length <= P2.lineIdx) {
      P2.history.push({ speaker, text: String(line.text || '') });
    }

    const wrap = document.getElementById('p2DialogWrap');
    const spkEl = document.getElementById('p2Speaker');
    const txtEl = document.getElementById('p2DialogTxt');
    const progEl = document.getElementById('p2ProgFill');
    const gemEl = document.getElementById('p2NextGem');

    if (wrap) wrap.classList.toggle('narration', isNarration);
    if (spkEl) spkEl.textContent = speaker;
    if (progEl) progEl.style.width = `${(((P2.lineIdx + 1) / st.lines.length) * 100).toFixed(1)}%`;
    if (gemEl) gemEl.classList.remove('show');

    const hasRealCg = line.cg ? await checkAsset(line.cg) : false;
    if (!P2.activeStory) return;

    const bgFallback = (window.ART_ASSETS && ART_ASSETS.bgLava) || '';
    const portraitUrl = getFallbackVisual(line.heroId || st.heroId, line.skinId !== undefined ? line.skinId : st.skinId);
    const targetSrc = hasRealCg ? line.cg : portraitUrl;
    const isFullBleedPortrait = !hasRealCg && (/^data:image\/jpeg/i.test(targetSrc) || /\.jpe?g(\?|$)/i.test(targetSrc));
    crossfadeVisual(targetSrc, !hasRealCg && !isFullBleedPortrait, isNarration, hasRealCg ? line.cg : bgFallback);

    const hasVoice = await playLineVoice(line, st);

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
          scheduleAutoNext(Math.max(1500, P2.fullText.length * 72));
        }
      }
    }, 28);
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

  /* ==================== 5. 對外控制 API ==================== */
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
      P2.uiHidden = false;
      P2.logOpen = false;
      P2.history = [];
      P2.curSrc = '';

      const shell = document.getElementById('p2AvgStage');
      if (shell) shell.classList.remove('ui-hidden');
      const drawer = document.getElementById('p2LogDrawer');
      if (drawer) drawer.classList.remove('open');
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
      if (!P2.activeStory || P2.logOpen) return;
      if (P2.uiHidden) { this.toggleHideUI(false); return; }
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
      if (P2.autoPlay && !P2.typing) scheduleAutoNext(850);
      else clearTimeout(P2.autoTimer);
    },
    toggleHideUI(force) {
      P2.uiHidden = typeof force === 'boolean' ? force : !P2.uiHidden;
      const shell = document.getElementById('p2AvgStage');
      if (shell) shell.classList.toggle('ui-hidden', P2.uiHidden);
    },
    toggleLog(force) {
      P2.logOpen = typeof force === 'boolean' ? force : !P2.logOpen;
      const drawer = document.getElementById('p2LogDrawer');
      const list = document.getElementById('p2LogList');
      if (P2.logOpen && list) {
        clearTimeout(P2.autoTimer);
        list.innerHTML = P2.history.map(item => `
          <div class="p2-log-item">
            <div class="p2-log-spk">${esc(item.speaker)}</div>
            <div class="p2-log-txt">${esc(item.text)}</div>
          </div>`).join('');
        list.scrollTop = list.scrollHeight;
      }
      if (drawer) drawer.classList.toggle('open', P2.logOpen);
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
      P2.uiHidden = false;
      P2.logOpen = false;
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