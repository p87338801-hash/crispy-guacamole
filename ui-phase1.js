/* ============================================================================
 * ⚔️ 緋紅女武神 RPG — V3.1 動態大廳＆背景自動抓取旗艦版 (ui-phase1.js)
 * 新增：
 * 1. 大廳雙軌 MP4 人物動畫自動偵測（待機循環＋點擊互動演出）＋ 2.5D 立繪呼吸/彈跳/粒子
 * 2. 大廳背景 5 層優先自動抓取（時裝專屬 → 角色專屬 → bg/多圖輪播＆MP4 → 關卡主題 → 保底）
 * 3. 進戰場／開彈窗／切背景自動暫停影片省電，返回大廳自動續播
 * 完整保留 V3.0 全部系統（GM／掛機箱／在線獎勵／頒獎窗／殿堂／3格輪盤／慶典牆／儲值5分頁）
 * ============================================================================ */
(function () {
  if (window.__P1_LOBBY_LOADED__) return;
  window.__P1_LOBBY_LOADED__ = true;

  const P1 = {
    inLobby: true,
    eventEndTs: 0,
    syncTimer: null,
    bannerTimer: null,
    bgRotateTimer: null,
    bannerIdx: 0,
    bubbleTimer: null,
    signTab: 'sign',
    heroViewId: 'H10',
    heroTab: 'gallery',
    heroSkillIdx: 0,
    shopTab: 'recharge',
    wheelTab: 'spin',
    wheelSpinning: false,
    wheelSkip: false,
    wheelIdx: 0,
    initDone: false,

    // V3.1 大廳動畫與背景自動抓取狀態
    animMode: 'video', // 'video' | 'art'
    heroMediaKey: '',
    heroMediaSeq: 0,
    hasLobbyVideo: false,
    lobbyBaseUrl: '',
    lobbyReactUrl: '',
    lobbyVidState: 'base', // 'base' | 'react'
    lobbyVidSwitching: false,
    lobbyReactStartTs: 0,
    vidCache: {},

    bgCache: {},
    bgPool: null,
    bgPoolIdx: 0,
    bgActiveLayer: 'A',
    bgCurrentUrl: '',
    bgCurrentIsVideo: false,
    bgKey: '',
    bgSeq: 0
  };
  try {
    const savedMode = localStorage.getItem('valk_lobby_anim_v31');
    if (savedMode === 'video' || savedMode === 'art') P1.animMode = savedMode;
  } catch {}

  const HERO_PROFILE = {
    H1:  { elem: '⚜️ 聖風', col: '#34d399', spark: '🍃', tags: ['均衡斬擊', '新手成長'] },
    H2:  { elem: '🔥 烈焰', col: '#fb923c', spark: '🔥', tags: ['群體灼燒', '火浪推進'] },
    H3:  { elem: '❄️ 冰霜', col: '#38bdf8', spark: '❄️', tags: ['劍氣穿刺', '穩定輸出'] },
    H4:  { elem: '⚡ 雷霆', col: '#818cf8', spark: '⚡', tags: ['高速影斬', '連鎖雷擊'] },
    H5:  { elem: '⚡ 紫電', col: '#c084fc', spark: '⚡', tags: ['高頻暴擊', '夜影收割'] },
    H6:  { elem: '⚜️ 聖光', col: '#fde047', spark: '✨', tags: ['星辰劍雨', '全隊增幅'] },
    H7:  { elem: '🔥 煉獄', col: '#f97316', spark: '🔥', tags: ['熔柱爆發', '滅世隕石'] },
    H8:  { elem: '⚡ 雷神', col: '#60a5fa', spark: '⚡', tags: ['九天雷劫', '雷神覺醒'] },
    H9:  { elem: '🩸 血月', col: '#f43f5e', spark: '🩸', tags: ['血月狂暴', '極致毀滅'] },
    H10: { elem: '🔥 龍炎', col: '#f5d076', spark: '✨', tags: ['全屏劍雨', '劍神降臨'] }
  };

  const WHEEL_PRIZES = [
    { id: 'W1', ico: '💎', name: '鑽石 ×1200', type: 'dia',    val: 1200,   r: 'UR',  w: 4  },
    { id: 'W2', ico: '🔮', name: '裝備箱 ×80', type: 'chests', val: 80,     r: 'SSR', w: 11 },
    { id: 'W3', ico: '💎', name: '鑽石 ×500',  type: 'dia',    val: 500,    r: 'SSR', w: 13 },
    { id: 'W4', ico: '💠', name: '覺醒石 ×12', type: 'stones', val: 12,     r: 'SR',  w: 16 },
    { id: 'W5', ico: '💎', name: '鑽石 ×250',  type: 'dia',    val: 250,    r: 'SR',  w: 18 },
    { id: 'W6', ico: '🔮', name: '裝備箱 ×35', type: 'chests', val: 35,     r: 'R',   w: 18 },
    { id: 'W7', ico: '💠', name: '覺醒石 ×6',  type: 'stones', val: 6,      r: 'R',   w: 12 },
    { id: 'W8', ico: '💰', name: '金幣 ×100K', type: 'gold',   val: 100000, r: 'N',   w: 8  }
  ];

  const WHEEL_TASKS = [
    { id: 'WT_SIGN',   name: '完成今日簽到',         type: 'sign',   target: 1,   coins: 1 },
    { id: 'WT_STG3',   name: '推進戰場至第 3 關',    type: 'stage',  target: 3,   coins: 1 },
    { id: 'WT_STG10',  name: '推進戰場至第 10 關',   type: 'stage',  target: 10,  coins: 2 },
    { id: 'WT_STG25',  name: '推進戰場至第 25 關',   type: 'stage',  target: 25,  coins: 2 },
    { id: 'WT_CH20',   name: '累計開啟 20 個裝備箱', type: 'chests', target: 20,  coins: 1 },
    { id: 'WT_CH100',  name: '累計開啟 100 個裝備箱', type: 'chests', target: 100, coins: 2 },
    { id: 'WT_KILL50', name: '累計擊殺 50 隻魔物',   type: 'kills',  target: 50,  coins: 1 },
    { id: 'WT_PULL11', name: '累計召喚 11 次女武神', type: 'pulls',  target: 11,  coins: 2 }
  ];

  const ONLINE_REWARDS = [
    { sec: 60,   lbl: '1分鐘',  dia: 100, chests: 10, stones: 0, coins: 0 },
    { sec: 180,  lbl: '3分鐘',  dia: 150, chests: 15, stones: 2, coins: 0 },
    { sec: 300,  lbl: '5分鐘',  dia: 200, chests: 20, stones: 3, coins: 0 },
    { sec: 600,  lbl: '10分鐘', dia: 300, chests: 30, stones: 5, coins: 0 },
    { sec: 1200, lbl: '20分鐘', dia: 500, chests: 50, stones: 8, coins: 1 }
  ];

  const SIGN_MILESTONES = [
    { days: 5,  dia: 500,  chests: 40,  stones: 5,  coins: 1 },
    { days: 10, dia: 1000, chests: 80,  stones: 10, coins: 2 },
    { days: 15, dia: 1800, chests: 120, stones: 18, coins: 2 },
    { days: 20, dia: 3000, chests: 200, stones: 30, coins: 3 }
  ];

  const GROWTH_FUND_TIERS = [
    { lv: 5,   freeDia: 200,  vipDia: 800,  vipChests: 30  },
    { lv: 15,  freeDia: 300,  vipDia: 1200, vipChests: 50  },
    { lv: 30,  freeDia: 400,  vipDia: 1800, vipChests: 80  },
    { lv: 50,  freeDia: 500,  vipDia: 2500, vipChests: 120 },
    { lv: 80,  freeDia: 600,  vipDia: 3200, vipChests: 160 },
    { lv: 120, freeDia: 800,  vipDia: 4500, vipChests: 220 },
    { lv: 200, freeDia: 1000, vipDia: 6000, vipChests: 300 }
  ];

  const CUM_TOPUP_TIERS = [
    { need: 99,   title: '累儲 NT$99 啟航禮',  dia: 1000,  chests: 80,   stones: 10,  heroId: '' },
    { need: 290,  title: '累儲 NT$290 進階禮', dia: 2500,  chests: 180,  stones: 20,  heroId: '' },
    { need: 890,  title: '累儲 NT$890 炎姬禮', dia: 4000,  chests: 300,  stones: 35,  heroId: 'H7' },
    { need: 1990, title: '累儲 NT$1990 血皇禮', dia: 8000,  chests: 600,  stones: 60,  heroId: 'H9' },
    { need: 3990, title: '累儲 NT$3990 龍帝禮', dia: 15000, chests: 1000, stones: 100, heroId: 'H10' }
  ];

  const MINI_BANNERS = [
    { title: '在線領豪禮', sub: '滿20分送鑽＋神域幣', grad: 'linear-gradient(125deg,#0f766e,#1d4ed8 55%,#6d28d9)', act: () => P1UI.openOnline() },
    { title: '女武神十連', sub: 'UR 龍帝召喚保底 UP', grad: 'linear-gradient(125deg,#1d4ed8,#7e22ce 55%,#be185d)', act: () => openModal('gachaModal') },
    { title: '5500% 基金', sub: '等級達標免費＋尊榮領', grad: 'linear-gradient(125deg,#92400e,#be123c 55%,#581c87)', act: () => P1UI.openShop('fund') }
  ];

  /* ---------- 工具與媒體探測 ---------- */
  const LOCAL_PROBE_CACHE = {};
  async function checkMedia(path) {
    if (!path) return false;
    if (typeof probeMedia === 'function') return probeMedia(path);
    if (LOCAL_PROBE_CACHE[path] !== undefined) return LOCAL_PROBE_CACHE[path];
    try {
      const r = await fetch(path, { method: 'HEAD' });
      LOCAL_PROBE_CACHE[path] = r.ok;
      return r.ok;
    } catch {
      LOCAL_PROBE_CACHE[path] = false;
      return false;
    }
  }
  async function findFirstMedia(paths) {
    const checks = await Promise.all(paths.map(p => checkMedia(p).then(ok => (ok ? p : ''))));
    return checks.find(Boolean) || '';
  }
  function isVideoPath(p) { return /\.mp4(\?.*)?$/i.test(String(p || '')); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function getHeroes() { return typeof HEROES !== 'undefined' ? HEROES : []; }
  function getSkins() { return typeof SKINS !== 'undefined' ? SKINS : []; }
  function getRarity(r) { return (typeof RARITY !== 'undefined' && RARITY[r]) || { label: r, color: '#f5d076', rank: 1 }; }
  function getSkillSet(style) { return (typeof SKILL_SETS !== 'undefined' && SKILL_SETS[style]) || { name: '劍聖流', skills: [] }; }
  function getUidKey() { return (window.G && G.data && G.data.uid) || (typeof UID !== 'undefined' && UID) || 'local'; }
  function getTodayStr() { return (window.G && G.data && G.data.dailyDate) || new Date().toISOString().slice(0, 10); }
  function getMonthKey() { return getTodayStr().slice(0, 7); }
  function getWeekKey() {
    const dt = new Date();
    const jan1 = new Date(dt.getFullYear(), 0, 1);
    const wk = Math.ceil((((dt - jan1) / 86400000) + jan1.getDay() + 1) / 7);
    return `${dt.getFullYear()}-W${String(wk).padStart(2, '0')}`;
  }

  function defaultMeta() {
    return {
      afkLastClaimMs: Date.now() - 180000,
      wheelCoins: 1,
      wheelTasks: {},
      signMilestones: {},
      fundFree: {},
      fundVip: {},
      cumTopup: {},
      supplyDaily: '',
      supplyWeekly: '',
      supplyMonthly: '',
      onlineDate: getTodayStr(),
      onlineSec: 0,
      onlineClaimed: {}
    };
  }

  function getMeta() {
    const key = 'valk_v3meta_' + getUidKey();
    let localM = null;
    try { localM = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
    if (!window.G || !G.data) return Object.assign(defaultMeta(), localM || {});
    if (!G.data.v3Meta || typeof G.data.v3Meta !== 'object') {
      G.data.v3Meta = Object.assign(defaultMeta(), localM || {});
    } else if (localM && typeof localM === 'object') {
      const m = G.data.v3Meta;
      ['wheelTasks', 'signMilestones', 'fundFree', 'fundVip', 'cumTopup', 'onlineClaimed'].forEach(k => {
        m[k] = Object.assign({}, localM[k] || {}, m[k] || {});
      });
      if (!m.afkLastClaimMs) m.afkLastClaimMs = localM.afkLastClaimMs || (Date.now() - 180000);
      if (typeof m.wheelCoins !== 'number') m.wheelCoins = typeof localM.wheelCoins === 'number' ? localM.wheelCoins : 1;
      if (localM.supplyDaily > (m.supplyDaily || '')) m.supplyDaily = localM.supplyDaily;
      if (localM.supplyWeekly > (m.supplyWeekly || '')) m.supplyWeekly = localM.supplyWeekly;
      if (localM.supplyMonthly > (m.supplyMonthly || '')) m.supplyMonthly = localM.supplyMonthly;
      if (localM.onlineDate === getTodayStr()) m.onlineSec = Math.max(Number(m.onlineSec) || 0, Number(localM.onlineSec) || 0);
    }
    const m = G.data.v3Meta;
    const today = getTodayStr();
    if (m.onlineDate !== today) {
      m.onlineDate = today;
      m.onlineSec = 0;
      m.onlineClaimed = {};
    }
    return m;
  }

  function saveMeta(markDirty = true) {
    const m = getMeta();
    try { localStorage.setItem('valk_v3meta_' + getUidKey(), JSON.stringify(m)); } catch {}
    if (markDirty && window.G) {
      G.dirty = true;
      if (typeof renderAllUI === 'function') renderAllUI(false);
      if (typeof syncCloud === 'function') syncCloud(false);
    }
  }

  function calcAfkLoot() {
    const m = getMeta();
    const sec = Math.max(0, Math.min(12 * 3600, Math.floor((Date.now() - (Number(m.afkLastClaimMs) || Date.now())) / 1000)));
    const mins = sec / 60;
    const stg = (window.G && G.data && Number(G.data.stage)) || 1;
    const st = typeof calcDerived === 'function' ? calcDerived() : { goldMult: 1 };
    const gold = mins >= 0.5 ? Math.round(mins * (140 + stg * 85) * (st.goldMult || 1)) : 0;
    const dia = Math.floor(mins * 1.6);
    const chests = mins >= 1 ? Math.max(1, Math.floor(mins * 0.7)) : 0;
    const stones = Math.floor(mins / 25);
    const hh = String(Math.floor(sec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return { sec, mins, timeStr: `${hh}:${mm}:${ss}`, gold, dia, chests, stones, ready: sec >= 60 };
  }

  function getWheelTaskProg(t) {
    if (!window.G || !G.data) return 0;
    const d = G.data;
    if (t.type === 'sign') return d.dailySigned ? 1 : 0;
    if (t.type === 'stage') return Number(d.stage) || 1;
    if (t.type === 'chests') return Number(d.chestOpened) || 0;
    if (t.type === 'kills') return Number(d.kills) || 0;
    if (t.type === 'pulls') return Number(d.totalPulls) || 0;
    return 0;
  }

  function hasWheelNotice() {
    const m = getMeta();
    if ((m.wheelCoins || 0) > 0) return true;
    return WHEEL_TASKS.some(t => !m.wheelTasks[t.id] && getWheelTaskProg(t) >= t.target);
  }
  function hasOnlineNotice() {
    const m = getMeta();
    return ONLINE_REWARDS.some(r => m.onlineSec >= r.sec && !m.onlineClaimed[r.sec]);
  }
  function hasSignMilestoneNotice() {
    const m = getMeta(), streak = (window.G && G.data && Number(G.data.loginStreak)) || 0;
    return SIGN_MILESTONES.some(ms => streak >= ms.days && !m.signMilestones[ms.days]);
  }
  function hasFundNotice() {
    if (!window.G || !G.data) return false;
    const m = getMeta(), lv = Number(G.data.lv) || 1;
    const vipOn = (typeof getVipLevel === 'function' ? getVipLevel(G.data.vipExp) : 0) >= 1;
    return GROWTH_FUND_TIERS.some(t => lv >= t.lv && (!m.fundFree[t.lv] || (vipOn && !m.fundVip[t.lv])));
  }
  function hasCumTopupNotice() {
    if (!window.G || !G.data) return false;
    const m = getMeta(), exp = Number(G.data.vipExp) || 0;
    return CUM_TOPUP_TIERS.some(t => exp >= t.need && !m.cumTopup[t.need]);
  }
  function hasFreeSupplyNotice() {
    const m = getMeta();
    return m.supplyDaily !== getTodayStr() || m.supplyWeekly !== getWeekKey() || m.supplyMonthly !== getMonthKey();
  }

  function getEventEndTs() {
    const key = 'valk_p1_evt_end_v1';
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved && saved > Date.now() + 3600 * 1000) return saved;
      const end = Date.now() + (12 * 86400 + 22 * 3600) * 1000;
      localStorage.setItem(key, String(end));
      return end;
    } catch { return Date.now() + (12 * 86400 + 22 * 3600) * 1000; }
  }
  function fmtCountdown(ms) {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d > 0 ? `${d}d${String(h).padStart(2, '0')}h` : `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}m`;
  }

  /* ==================== 1. 注入樣式（升級雙層背景運鏡＋雙軌影片＋2.5D立繪動畫） ==================== */
  function injectStyles() {
    if (document.getElementById('p1-phase1-style')) return;
    const style = document.createElement('style');
    style.id = 'p1-phase1-style';
    style.textContent = `
      #p1Lobby {
        position: absolute; inset: 0; z-index: 60;
        display: flex; flex-direction: column; justify-content: space-between;
        background: #060914; overflow: hidden;
        opacity: 1; transition: opacity 0.24s ease, transform 0.24s ease;
      }
      #p1Lobby.hidden { opacity: 0; pointer-events: none; transform: scale(1.03); }

      /* 雙層無縫交叉淡入淡出背景 ＋ 動態 MP4 背景 ＋ Ken Burns 慢運鏡 */
      .p1-bg-layer {
        position: absolute; inset: -16px; z-index: 0;
        background-size: cover; background-position: center 35%;
        opacity: 0; transition: opacity 0.65s ease;
        animation: p1BgDrift 22s ease-in-out infinite alternate;
        will-change: transform, opacity;
      }
      .p1-bg-layer.on { opacity: 1; }
      .p1-bg-layer.fallback { filter: brightness(0.62) saturate(1.18) blur(2px); }
      .p1-bg-layer.custom { filter: brightness(0.86) saturate(1.08); }
      @keyframes p1BgDrift {
        0%   { transform: scale(1.04) translate3d(-1.2%, -0.6%, 0); }
        50%  { transform: scale(1.10) translate3d(1.2%, 0.8%, 0); }
        100% { transform: scale(1.06) translate3d(-0.6%, 1.2%, 0); }
      }
      .p1-bg-vid {
        position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: center center;
        opacity: 0; transition: opacity 0.55s ease; pointer-events: none;
      }
      .p1-bg-vid.on { opacity: 1; }

      .p1-bg-overlay {
        position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background:
          radial-gradient(circle at 50% 34%, var(--p1-tint, rgba(168, 85, 247, 0.22)) 0%, rgba(10, 14, 28, 0.28) 56%, rgba(5, 7, 15, 0.90) 100%),
          linear-gradient(180deg, rgba(5, 8, 18, 0.82) 0%, rgba(5, 8, 18, 0.04) 24%, rgba(5, 8, 18, 0.06) 68%, rgba(5, 8, 18, 0.95) 100%);
        transition: background 0.5s ease;
      }

      /* 大廳飄浮氛圍光點 */
      .p1-motes { position: absolute; inset: 0; z-index: 2; pointer-events: none; overflow: hidden; }
      .p1-mote {
        position: absolute; bottom: -14px; border-radius: 50%;
        background: radial-gradient(circle, #fffbeb 0%, var(--p1-mote-col, #f5d076) 55%, transparent 100%);
        opacity: 0; animation: p1MoteRise linear infinite;
      }
      @keyframes p1MoteRise {
        0%   { transform: translate3d(0, 0, 0) scale(0.6); opacity: 0; }
        18%  { opacity: 0.72; }
        82%  { opacity: 0.45; }
        100% { transform: translate3d(var(--dx, 18px), -86vh, 0) scale(1.15); opacity: 0; }
      }

      /* 人物舞台：支援 2.5D 立繪動畫 ＆ 雙軌 MP4 無縫切換 */
      .p1-hero-stage {
        position: absolute; inset: 0; z-index: 3;
        display: flex; align-items: flex-end; justify-content: center;
        padding-bottom: 66px; overflow: hidden; cursor: pointer;
      }
      .p1-hero-aura {
        position: absolute; width: 320px; height: 320px; bottom: 88px; border-radius: 50%;
        background: radial-gradient(circle, var(--p1-aura-col, rgba(245, 208, 118, 0.30)), rgba(244, 114, 182, 0.16) 48%, transparent 72%);
        animation: p1AuraBreath 3.4s ease-in-out infinite; pointer-events: none;
        transition: transform 0.25s ease, opacity 0.25s ease;
      }
      .p1-hero-stage.speaking .p1-hero-aura { animation-duration: 1.3s; opacity: 1; }
      @keyframes p1AuraBreath { 0%,100%{transform:scale(0.92);opacity:0.60} 50%{transform:scale(1.12);opacity:0.96} }

      .p1-hero-img {
        position: relative; z-index: 2; height: 76%; max-height: 550px; max-width: 96%;
        object-fit: contain; object-position: center bottom;
        filter: drop-shadow(0 16px 32px rgba(0, 0, 0, 0.78));
        transform-origin: center 84%;
        animation: p1HeroLive2D 4.4s ease-in-out infinite;
        transition: opacity 0.32s ease;
      }
      .p1-hero-img.fullbleed { width: 100%; height: 100%; max-height: none; max-width: none; object-fit: cover; object-position: center 20%; animation: p1FullBleedBreath 5.2s ease-in-out infinite; }
      .p1-hero-img.vid-hidden { opacity: 0; pointer-events: none; }
      .p1-hero-img.spring-hit { animation: p1HeroSpring 0.52s cubic-bezier(0.22, 1.4, 0.36, 1) forwards; }
      @keyframes p1HeroLive2D {
        0%   { transform: translate3d(0, 0, 0) scale(1, 1) rotate(0deg); }
        25%  { transform: translate3d(2px, -5px, 0) scale(1.012, 1.016) rotate(0.55deg); }
        50%  { transform: translate3d(0, -8px, 0) scale(1.018, 1.022) rotate(0deg); }
        75%  { transform: translate3d(-2px, -4px, 0) scale(1.010, 1.014) rotate(-0.55deg); }
        100% { transform: translate3d(0, 0, 0) scale(1, 1) rotate(0deg); }
      }
      @keyframes p1FullBleedBreath {
        0%,100% { transform: scale(1.02) translateY(0); }
        50%     { transform: scale(1.045) translateY(-4px); }
      }
      @keyframes p1HeroSpring {
        0%   { transform: scale(1, 1) translateY(0); }
        28%  { transform: scale(1.055, 0.96) translateY(-10px) rotate(1.2deg); }
        62%  { transform: scale(0.985, 1.025) translateY(-4px) rotate(-0.7deg); }
        100% { transform: scale(1, 1) translateY(0) rotate(0deg); }
      }

      /* 雙軌大廳角色動畫影片 */
      .p1-lobby-vid-wrap {
        position: absolute; inset: 0; z-index: 3; pointer-events: none;
        opacity: 0; transition: opacity 0.35s ease;
      }
      .p1-lobby-vid-wrap.on { opacity: 1; }
      .p1-lobby-vid {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: center 22%;
        opacity: 0; transition: opacity 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .p1-lobby-vid.active { opacity: 1; }
      #p1LobbyVidA { z-index: 1; }
      #p1LobbyVidB { z-index: 2; }

      /* 點擊粒子火花 */
      .p1-spark {
        position: absolute; z-index: 15; pointer-events: none; font-size: 16px;
        animation: p1SparkFly 0.78s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        text-shadow: 0 2px 8px rgba(0, 0, 0, 0.7);
      }
      @keyframes p1SparkFly {
        0%   { opacity: 1; transform: translate(-50%, -50%) scale(0.6); }
        100% { opacity: 0; transform: translate(calc(-50% + var(--sx)), calc(-50% + var(--sy))) scale(1.25); }
      }

      /* 舞台微調膠囊（動態/立繪切換 ＋ 換景鈕，僅在偵測到素材時顯示） */
      .p1-stage-pills {
        position: absolute; right: 10px; bottom: 82px; z-index: 12;
        display: flex; gap: 5px; pointer-events: auto;
      }
      .p1-stage-pill {
        display: none; align-items: center; gap: 3px;
        background: rgba(10, 15, 30, 0.78); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(245, 208, 118, 0.45); color: #fef3c7;
        border-radius: 99px; padding: 3px 8px; font-size: 9px; font-weight: 800; cursor: pointer;
        box-shadow: 0 3px 10px rgba(0,0,0,0.45);
      }
      .p1-stage-pill.show { display: inline-flex; }
      .p1-stage-pill.active { background: linear-gradient(135deg, rgba(190, 24, 93, 0.85), rgba(107, 33, 168, 0.85)); border-color: #f5d076; }

      /* 頂部 HUD */
      .p1-top { position: relative; z-index: 12; padding: calc(env(safe-area-inset-top, 6px) + 8px) 10px 6px; display: flex; flex-direction: column; gap: 6px; }
      .p1-top-row { display: flex; justify-content: space-between; align-items: center; gap: 5px; }
      .p1-prof {
        display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1;
        background: linear-gradient(90deg, rgba(12, 18, 34, 0.86), rgba(12, 18, 34, 0.32));
        border: 1px solid rgba(245, 208, 118, 0.32); border-radius: 14px; padding: 4px 8px 4px 5px;
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); cursor: pointer;
      }
      .p1-lv-badge {
        min-width: 44px; height: 36px; padding: 0 6px; border-radius: 10px; flex-shrink: 0;
        background: linear-gradient(155deg, #2a3454, #0d1324); border: 1.5px solid #f5d076;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
      }
      .p1-lv-num { font-size: 11px; font-weight: 900; color: #fef3c7; line-height: 1; }
      .p1-lv-lbl { font-size: 7px; font-weight: 800; color: #f5d076; letter-spacing: 0.5px; margin-top: 2px; }
      .p1-prof-info { min-width: 0; flex: 1; }
      .p1-prof-line1 { display: flex; align-items: center; gap: 4px; }
      .p1-srv { background: rgba(37, 99, 235, 0.55); border: 1px solid rgba(147, 197, 253, 0.45); color: #dbeafe; font-size: 8.5px; font-weight: 800; padding: 0 4px; border-radius: 4px; flex-shrink: 0; }
      .p1-name { font-size: 11.5px; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .p1-vip { background: linear-gradient(135deg, #be123c, #b45309); color: #fef3c7; font-size: 8px; font-weight: 900; padding: 0 4px; border-radius: 4px; border: 1px solid rgba(245, 208, 118, 0.65); flex-shrink: 0; display: none; }
      .p1-cp { font-size: 10.5px; font-weight: 900; color: #f5d076; margin-top: 1px; font-variant-numeric: tabular-nums; }

      .p1-res-grp { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .p1-res-pill {
        display: flex; align-items: center; gap: 3px;
        background: rgba(9, 13, 25, 0.86); border: 1px solid rgba(245, 208, 118, 0.28);
        border-radius: 99px; padding: 3px 7px; font-size: 10px; font-weight: 800;
        backdrop-filter: blur(8px); cursor: pointer; font-variant-numeric: tabular-nums;
      }
      .p1-plus { width: 14px; height: 14px; border-radius: 50%; margin-left: 2px; background: linear-gradient(135deg, #f5d076, #b8893a); color: #181207; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 900; }
      .p1-icon-btn { width: 27px; height: 27px; border-radius: 8px; background: rgba(16, 23, 42, 0.88); border: 1px solid rgba(245, 208, 118, 0.3); color: #f8fafc; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
      .p1-gm-btn {
        display: none; height: 27px; padding: 0 7px; border-radius: 8px; cursor: pointer;
        background: linear-gradient(135deg, #e11d48, #881337); border: 1px solid #f5d076;
        color: #fef3c7; font-size: 10px; font-weight: 900; align-items: center; justify-content: center;
        box-shadow: 0 0 10px rgba(225, 29, 72, 0.55);
      }

      .p1-chat-strip {
        display: flex; align-items: center; gap: 6px; padding: 4px 10px;
        background: rgba(9, 13, 26, 0.68); border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 99px; backdrop-filter: blur(8px); cursor: pointer; font-size: 10px; color: #e2e8f0;
      }
      .p1-chat-tag { color: #34d399; font-weight: 800; flex-shrink: 0; }
      .p1-chat-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }

      /* 左右精簡功能區 */
      .p1-mid { position: relative; z-index: 10; flex: 1; display: flex; justify-content: space-between; align-items: flex-start; padding: 4px 10px; pointer-events: none; }
      .p1-left-col { display: flex; flex-direction: column; gap: 8px; width: 110px; pointer-events: auto; }
      .p1-banner-mini {
        position: relative; height: 50px; border-radius: 12px; overflow: hidden; cursor: pointer;
        border: 1.5px solid rgba(245, 208, 118, 0.65); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
        display: flex; flex-direction: column; justify-content: center; padding: 5px 8px;
        transition: background 0.35s ease;
      }
      .p1-banner-mini img { position: absolute; right: -6px; bottom: -6px; width: 52px; height: 52px; object-fit: contain; opacity: 0.9; pointer-events: none; }
      .p1-bm-title { position: relative; z-index: 2; font-size: 11.5px; font-weight: 900; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,0.8); }
      .p1-bm-sub { position: relative; z-index: 2; font-size: 7.5px; font-weight: 800; color: #fde68a; margin-top: 1px; }
      .p1-bm-dots { position: absolute; left: 8px; bottom: 3px; z-index: 2; display: flex; gap: 3px; }
      .p1-bm-dots i { display: block; width: 4px; height: 4px; border-radius: 50%; background: rgba(255,255,255,0.35); }
      .p1-bm-dots i.on { width: 9px; border-radius: 99px; background: #fef08a; }

      .p1-act-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 6px; }
      .p1-act-item { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; background: none; border: none; padding: 0; cursor: pointer; color: #f8fafc; }
      .p1-act-orb {
        width: 44px; height: 44px; border-radius: 13px; position: relative;
        background: radial-gradient(circle at 30% 20%, rgba(45, 58, 96, 0.92), rgba(11, 16, 30, 0.94));
        border: 1.5px solid rgba(245, 208, 118, 0.52);
        box-shadow: 0 5px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.22);
        display: flex; align-items: center; justify-content: center; font-size: 19px; transition: transform 0.12s;
      }
      .p1-act-item:active .p1-act-orb { transform: scale(0.91); }
      .p1-act-orb.gold { background: radial-gradient(circle at 30% 20%, #92400e, #1f1407); border-color: #f5d076; }
      .p1-act-orb.blue { background: radial-gradient(circle at 30% 20%, #1e40af, #0b1433); border-color: #60a5fa; }
      .p1-act-orb.teal { background: radial-gradient(circle at 30% 20%, #0f766e, #082026); border-color: #2dd4bf; }
      .p1-act-orb.pink { background: radial-gradient(circle at 30% 20%, #9d174d, #24091b); border-color: #f472b6; }
      .p1-act-lbl { font-size: 9.5px; font-weight: 800; color: #fef3c7; text-shadow: 0 1px 4px #000, 0 0 6px #000; line-height: 1.1; }
      .p1-act-cd { font-size: 7.5px; font-weight: 800; color: #7dd3fc; background: rgba(6, 10, 22, 0.78); padding: 0 4px; border-radius: 4px; }

      .p1-right-col { display: flex; flex-direction: column; gap: 7px; align-items: flex-end; pointer-events: auto; }
      .p1-rbtn {
        width: 46px; height: 46px; border-radius: 13px; position: relative;
        background: linear-gradient(160deg, rgba(22, 30, 54, 0.84), rgba(9, 13, 25, 0.9));
        border: 1px solid rgba(245, 208, 118, 0.34); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        color: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center;
        cursor: pointer; padding: 0; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
      }
      .p1-rbtn:active { transform: scale(0.92); }
      .p1-rbtn .ri { font-size: 16px; line-height: 1; }
      .p1-rbtn .rl { font-size: 8.5px; font-weight: 800; color: #f5d076; margin-top: 2px; }
      .p1-rbtn.pink { border-color: rgba(244, 114, 182, 0.65); background: linear-gradient(160deg, rgba(131, 24, 67, 0.86), rgba(18, 14, 34, 0.92)); }

      .p1-hero-bubble {
        position: absolute; left: 16px; right: 16px; bottom: 112px; z-index: 11; pointer-events: none;
        background: rgba(10, 14, 28, 0.88); backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.52); border-radius: 12px;
        padding: 7px 12px; font-size: 11.5px; font-weight: 700; color: #fef3c7; text-align: center;
        opacity: 0; transform: translateY(8px); transition: opacity 0.24s, transform 0.24s;
      }
      .p1-hero-bubble.show { opacity: 1; transform: translateY(0); }

      /* 底部導覽 ＋ 即時掛機寶箱 ＋ 進入戰場 */
      .p1-bottom {
        position: relative; z-index: 12;
        padding: 8px 8px calc(env(safe-area-inset-bottom, 8px) + 10px);
        display: flex; align-items: flex-end; justify-content: space-between; gap: 6px;
        background: linear-gradient(0deg, rgba(4, 6, 14, 0.96) 0%, rgba(4, 6, 14, 0.62) 68%, transparent 100%);
      }
      .p1-nav-left { display: flex; gap: 5px; flex: 1; min-width: 0; }
      .p1-nav-tab {
        flex: 1; height: 48px; border-radius: 11px; position: relative;
        background: linear-gradient(180deg, rgba(24, 33, 58, 0.88), rgba(10, 14, 26, 0.94));
        border: 1px solid rgba(245, 208, 118, 0.28); color: #f1f5f9; font-size: 9px; font-weight: 800;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 0;
      }
      .p1-nav-tab .ni { font-size: 15px; line-height: 1; }
      .p1-nav-tab:active { transform: scale(0.94); }

      .p1-afk-btn {
        position: relative; width: 54px; height: 54px; border-radius: 14px; flex-shrink: 0;
        background: radial-gradient(circle at 50% 25%, #78350f, #1c1208 75%);
        border: 1.5px solid #f5d076; color: #fef3c7; cursor: pointer; padding: 0;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.65);
      }
      .p1-afk-btn.glow { animation: p1AfkBounce 1.8s ease-in-out infinite; }
      @keyframes p1AfkBounce { 0%,100%{transform:translateY(0);box-shadow:0 5px 15px rgba(245,208,118,0.28)} 50%{transform:translateY(-3px);box-shadow:0 8px 22px rgba(245,208,118,0.68)} }
      .p1-afk-ico { font-size: 21px; line-height: 1; }
      .p1-afk-time { font-size: 8px; font-weight: 900; color: #fde68a; font-variant-numeric: tabular-nums; }

      .p1-battle-cta {
        position: relative; width: 126px; height: 56px; border-radius: 15px; flex-shrink: 0;
        background: linear-gradient(135deg, #b45309 0%, #e11d48 52%, #7e22ce 100%);
        border: 1.5px solid #f5d076; color: #fff; cursor: pointer; padding: 0 8px;
        display: flex; align-items: center; justify-content: space-between; gap: 5px;
        animation: p1CtaPulse 2.4s ease-in-out infinite;
      }
      .p1-battle-cta:active { transform: scale(0.95); }
      @keyframes p1CtaPulse { 0%,100%{box-shadow:0 6px 20px rgba(225,29,72,0.42),0 0 12px rgba(245,208,118,0.35)} 50%{box-shadow:0 6px 26px rgba(225,29,72,0.65),0 0 22px rgba(245,208,118,0.72)} }
      .p1-cta-orb { width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0; background: radial-gradient(circle at 35% 30%, #fef08a, #f59e0b 55%, #7c2d12); border: 1.5px solid #fffbeb; display: flex; align-items: center; justify-content: center; font-size: 15px; }
      .p1-cta-txt { text-align: left; min-width: 0; }
      .p1-cta-main { font-size: 12px; font-weight: 900; color: #fffbeb; line-height: 1.1; }
      .p1-cta-sub { font-size: 8px; font-weight: 800; color: #fde68a; margin-top: 2px; white-space: nowrap; }

      #p1BackLobbyBtn {
        position: absolute; left: 8px; bottom: 8px; z-index: 9;
        background: linear-gradient(135deg, rgba(20, 28, 52, 0.9), rgba(88, 28, 135, 0.88));
        border: 1px solid rgba(245, 208, 118, 0.65); color: #fef3c7; border-radius: 99px;
        padding: 4px 10px; font-size: 10px; font-weight: 900; display: flex; align-items: center; gap: 4px;
        cursor: pointer; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55); backdrop-filter: blur(8px);
      }

      /* 共用彈窗框架 */
      .p1-modal {
        z-index: 105 !important; align-items: center !important; justify-content: center !important;
        padding: 10px !important; background: rgba(3, 6, 14, 0.88) !important;
        backdrop-filter: blur(10px) !important; -webkit-backdrop-filter: blur(10px) !important;
      }
      .p1-panel {
        position: relative; width: 100%; max-width: 446px; max-height: 91dvh;
        border-radius: 22px; overflow: hidden; display: flex; flex-direction: column;
        border: 1.5px solid rgba(245, 208, 118, 0.6);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.88), 0 0 28px rgba(245, 208, 118, 0.16);
        animation: p1PopIn 0.2s cubic-bezier(0.2, 0.9, 0.3, 1);
      }
      @keyframes p1PopIn { from{opacity:0;transform:scale(0.95) translateY(10px)} to{opacity:1;transform:scale(1) translateY(0)} }
      .p1-x {
        position: absolute; top: 10px; right: 10px; z-index: 25;
        width: 30px; height: 30px; border-radius: 50%;
        background: rgba(8, 12, 24, 0.82); border: 1px solid rgba(245, 208, 118, 0.52);
        color: #fef3c7; font-size: 14px; font-weight: 900; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
      }
      .p1-gold-title {
        font-size: 20px; font-weight: 900; letter-spacing: 1.5px;
        background: linear-gradient(180deg, #fffbeb 0%, #f5d076 52%, #b8893a 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.85));
      }
      .p1-gold-cta {
        position: relative; z-index: 3; width: 100%; padding: 10px 14px; border-radius: 99px;
        background: linear-gradient(180deg, #fef08a 0%, #f5d076 48%, #c6923a 100%);
        border: 1.5px solid #fffbeb; color: #2a1805; font-size: 13px; font-weight: 900;
        cursor: pointer; box-shadow: 0 8px 22px rgba(245, 208, 118, 0.34);
      }
      .p1-gold-cta:disabled { background: rgba(30, 41, 59, 0.85); border-color: rgba(148, 163, 184, 0.35); color: #94a3b8; box-shadow: none; cursor: default; }
      .p1-scroll { overflow-y: auto; -webkit-overflow-scrolling: touch; flex: 1; }
      .p1-seg-tabs {
        display: flex; gap: 3px; background: rgba(7, 10, 20, 0.78); padding: 3px;
        border-radius: 11px; border: 1px solid rgba(245, 208, 118, 0.22); margin-bottom: 9px;
      }
      .p1-seg-btn {
        flex: 1; background: transparent; color: #94a3b8; border: 1px solid transparent;
        border-radius: 8px; padding: 6px 2px; font-size: 10px; font-weight: 800; cursor: pointer; white-space: nowrap;
      }
      .p1-seg-btn.active {
        background: linear-gradient(135deg, rgba(190, 18, 60, 0.88), rgba(180, 83, 9, 0.88));
        color: #fffbeb; border-color: rgba(245, 208, 118, 0.65);
      }

      /* ✦ 恭喜獲得 ✦ 金光頒獎彈窗 */
      #p1RewardOverlay {
        position: fixed; inset: 0; z-index: 185; display: none; align-items: center; justify-content: center;
        background: radial-gradient(circle at 50% 42%, rgba(245, 208, 118, 0.26) 0%, rgba(5, 8, 18, 0.92) 62%);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 20px; cursor: pointer;
      }
      #p1RewardOverlay.open { display: flex; animation: p1PopIn 0.22s ease; }
      .p1-rew-box { width: 100%; max-width: 360px; text-align: center; }
      .p1-rew-head {
        font-size: 24px; font-weight: 900; letter-spacing: 3px; color: #fffbeb;
        text-shadow: 0 0 22px rgba(245, 208, 118, 0.9), 0 3px 8px #000;
        padding-bottom: 10px; margin-bottom: 14px;
        border-bottom: 1px solid rgba(245, 208, 118, 0.45);
      }
      .p1-rew-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 18px; }
      .p1-rew-card {
        width: 82px; padding: 10px 6px; border-radius: 14px;
        background: linear-gradient(180deg, rgba(46, 36, 24, 0.95), rgba(14, 18, 32, 0.98));
        border: 1.5px solid #f5d076; box-shadow: 0 8px 24px rgba(245, 208, 118, 0.28);
      }
      .p1-rew-card .ri { font-size: 28px; line-height: 1.1; }
      .p1-rew-card .rv { font-size: 11px; font-weight: 900; color: #fef08a; margin-top: 4px; }
      .p1-rew-card .rn { font-size: 9px; color: #cbd5e1; margin-top: 1px; }

      /* A. 七日簽到＋累簽里程碑＋活躍 */
      .p1-sign-panel { background: radial-gradient(circle at 50% 15%, #2c2046 0%, #10162a 55%, #070a14 100%); padding: 14px 12px 15px; }
      .p1-sign-bg-hero { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 240px; height: 240px; object-fit: contain; opacity: 0.24; pointer-events: none; }
      .p1-sign-row { position: relative; z-index: 3; display: grid; gap: 7px; margin-bottom: 12px; }
      .p1-sign-row.r4 { grid-template-columns: repeat(4, 1fr); }
      .p1-sign-row.r3 { grid-template-columns: 1fr 1fr 1.28fr; margin-bottom: 12px; }
      .p1-day-card {
        position: relative; border-radius: 34px 34px 14px 14px; padding: 8px 4px 7px; text-align: center; cursor: pointer;
        background: linear-gradient(180deg, rgba(46, 36, 24, 0.92) 0%, rgba(16, 18, 30, 0.94) 60%, rgba(245, 208, 118, 0.16) 100%);
        border: 1.5px solid rgba(245, 208, 118, 0.45); box-shadow: 0 8px 18px rgba(0, 0, 0, 0.55);
      }
      .p1-day-card.stagger-up { transform: translateY(-4px); }
      .p1-day-card.stagger-dn { transform: translateY(4px); }
      .p1-day-card.day7 { background: linear-gradient(180deg, rgba(136, 19, 55, 0.92), rgba(45, 16, 44, 0.95) 58%, rgba(245, 208, 118, 0.30)); border-color: #f5d076; }
      .p1-day-card.ready { border-color: #fffbeb; box-shadow: 0 0 22px rgba(245, 208, 118, 0.65); }
      .p1-day-card.claimed { opacity: 0.52; filter: saturate(0.55); }
      .p1-day-num { width: 24px; height: 24px; margin: 0 auto 4px; border-radius: 50%; border: 1px solid rgba(245, 208, 118, 0.65); background: rgba(10, 12, 22, 0.85); font-size: 12px; font-weight: 900; color: #fef3c7; display: flex; align-items: center; justify-content: center; }
      .p1-day-ico { width: 40px; height: 40px; margin: 0 auto 3px; border-radius: 10px; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(245, 208, 118, 0.5); display: flex; flex-direction: column; align-items: center; justify-content: center; }
      .p1-day-dia { font-size: 10px; font-weight: 900; color: #7dd3fc; line-height: 1.1; }
      .p1-day-extra { font-size: 8px; font-weight: 700; color: #fde68a; }
      .p1-day-stamp { margin-top: 3px; font-size: 8px; font-weight: 900; padding: 1px 5px; border-radius: 99px; display: inline-block; }
      .p1-day-stamp.ok { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; }
      .p1-day-stamp.now { background: linear-gradient(90deg, #f5d076, #f59e0b); color: #181207; }
      .p1-day-stamp.lock { color: #94a3b8; }
      .p1-ms-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
      .p1-ms-btn {
        background: rgba(14, 20, 38, 0.9); border: 1px solid rgba(148, 163, 184, 0.3);
        border-radius: 10px; padding: 6px 4px; text-align: center; color: #cbd5e1; font-size: 9px; font-weight: 800; cursor: pointer;
      }
      .p1-ms-btn.ready { border-color: #f5d076; background: linear-gradient(180deg, rgba(146, 64, 14, 0.85), rgba(69, 26, 3, 0.95)); color: #fef3c7; animation: pulse 1.2s infinite; }
      .p1-ms-btn.done { border-color: rgba(16, 185, 129, 0.5); color: #6ee7b7; opacity: 0.65; }

      /* B. 全屏女武神鑑賞室 */
      .p1-hero-panel { height: 91dvh; background: radial-gradient(circle at 50% 26%, #2a1746 0%, #0d1326 55%, #050811 100%); padding: 11px 11px 9px; }
      .p1-hg-stage {
        position: relative; flex: 1; min-height: 205px; border-radius: 16px; overflow: hidden;
        background: radial-gradient(circle at 50% 55%, rgba(245, 208, 118, 0.16), rgba(7, 10, 22, 0.88) 70%);
        border: 1px solid rgba(245, 208, 118, 0.34); margin-bottom: 7px;
        display: flex; align-items: flex-end; justify-content: center;
      }
      .p1-hg-art { height: 94%; max-width: 92%; object-fit: contain; object-position: center bottom; filter: drop-shadow(0 12px 26px rgba(0, 0, 0, 0.85)); }
      .p1-hg-art.locked { filter: grayscale(0.92) brightness(0.55) drop-shadow(0 10px 20px #000); }
      .p1-hg-art.fullbleed { width: 100%; height: 100%; max-width: none; object-fit: cover; object-position: center 18%; }
      .p1-hg-tl { position: absolute; top: 8px; left: 9px; z-index: 4; display: flex; flex-direction: column; gap: 3px; }
      .p1-hg-rrow { display: flex; align-items: center; gap: 5px; }
      .p1-hg-rbadge { display: inline-block; font-size: 13px; font-weight: 900; font-style: italic; padding: 1px 9px; border-radius: 7px; color: #090d16; letter-spacing: 1px; }
      .p1-hg-elem { font-size: 9.5px; font-weight: 900; padding: 2px 7px; border-radius: 99px; background: rgba(9, 13, 25, 0.84); border: 1px solid rgba(255,255,255,0.28); color: #fff; }
      .p1-hg-name { font-size: 18px; font-weight: 900; color: #fffbeb; text-shadow: 0 2px 8px #000; }
      .p1-hg-tags { display: flex; gap: 4px; flex-wrap: wrap; }
      .p1-hg-tag { font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 6px; background: rgba(15, 23, 42, 0.86); border: 1px solid rgba(245, 208, 118, 0.42); color: #fde68a; }
      .p1-hg-tr { position: absolute; top: 8px; right: 9px; z-index: 4; }
      .p1-hg-pill { background: linear-gradient(135deg, rgba(219, 39, 119, 0.9), rgba(126, 34, 206, 0.9)); border: 1px solid #f5d076; color: #fffbeb; border-radius: 99px; padding: 4px 10px; font-size: 10px; font-weight: 900; cursor: pointer; }
      .p1-hg-info { background: rgba(10, 15, 30, 0.92); border: 1px solid rgba(245, 208, 118, 0.32); border-radius: 14px; padding: 8px 9px; margin-bottom: 7px; }
      .p1-hg-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 7px; }
      .p1-hg-stat { background: rgba(6, 9, 19, 0.78); border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 8px; padding: 4px 3px; text-align: center; }
      .p1-hg-stat span { display: block; font-size: 8px; color: #94a3b8; }
      .p1-hg-stat b { font-size: 11px; color: #fef3c7; }
      .p1-hg-skills { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-bottom: 6px; }
      .p1-hg-sk {
        height: 42px; border-radius: 10px; background: radial-gradient(circle at 50% 25%, rgba(45, 58, 96, 0.9), rgba(10, 14, 26, 0.96));
        border: 1.5px solid rgba(148, 163, 184, 0.32); display: flex; flex-direction: column; align-items: center; justify-content: center;
        cursor: pointer; font-size: 14px; line-height: 1; padding: 0 2px;
      }
      .p1-hg-sk.on { border-color: #f5d076; box-shadow: 0 0 10px rgba(245, 208, 118, 0.45); background: radial-gradient(circle at 50% 25%, rgba(146, 64, 14, 0.72), rgba(15, 23, 42, 0.96)); }
      .p1-hg-sk span { font-size: 7.5px; font-weight: 800; color: #e2e8f0; margin-top: 2px; white-space: nowrap; }
      .p1-hg-skdesc {
        font-size: 10px; color: #e2e8f0; background: rgba(6, 9, 19, 0.85);
        border: 1px solid rgba(245, 208, 118, 0.22); border-radius: 8px;
        padding: 5px 8px; margin-bottom: 7px; line-height: 1.4;
      }
      .p1-hg-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .p1-hg-strip { display: flex; gap: 7px; overflow-x: auto; padding: 3px 2px 2px; flex-shrink: 0; }
      .p1-hg-av { position: relative; width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0; border: 2px solid rgba(148, 163, 184, 0.35); background: #090d1a; overflow: hidden; cursor: pointer; transition: transform 0.15s; }
      .p1-hg-av.active { transform: scale(1.1); border-color: #fef08a; box-shadow: 0 0 14px rgba(245, 208, 118, 0.75); }
      .p1-hg-av.locked { filter: grayscale(0.95) brightness(0.55); }
      .p1-hg-av img { width: 100%; height: 100%; object-fit: cover; object-position: top center; }
      .p1-hg-av-tag { position: absolute; bottom: 0; left: 0; right: 0; background: rgba(6, 9, 18, 0.85); color: #f5d076; font-size: 7.5px; font-weight: 900; text-align: center; }

      /* C. 神域饋贈・橫向 3 視窗輪盤 */
      .p1-wheel-panel { background: radial-gradient(circle at 50% 10%, #1c3163 0%, #0d152c 52%, #070b17 100%); border-color: rgba(125, 211, 252, 0.65); padding: 14px 12px 15px; }
      .p1-slot-stage {
        position: relative; display: grid; grid-template-columns: 1fr 1.24fr 1fr; gap: 8px; align-items: center;
        background: linear-gradient(180deg, rgba(10, 18, 38, 0.92), rgba(6, 10, 22, 0.96));
        border: 1.5px solid rgba(125, 211, 252, 0.48); border-radius: 16px; padding: 12px 10px; margin-bottom: 10px;
      }
      .p1-slot-card {
        border-radius: 13px; padding: 10px 6px; text-align: center;
        background: rgba(18, 28, 52, 0.76); border: 1px solid rgba(148, 163, 184, 0.25); opacity: 0.62; transform: scale(0.92);
        transition: all 0.1s ease;
      }
      .p1-slot-card.center {
        opacity: 1; transform: scale(1.04); padding: 13px 6px;
        background: linear-gradient(180deg, rgba(180, 83, 9, 0.55), rgba(30, 20, 48, 0.95));
        border: 2px solid #fef08a; box-shadow: 0 0 22px rgba(245, 208, 118, 0.55);
      }
      .p1-slot-card .si { font-size: 28px; line-height: 1.1; }
      .p1-slot-card.center .si { font-size: 34px; }
      .p1-slot-card .sn { font-size: 10px; font-weight: 900; color: #fef3c7; margin-top: 4px; }
      .p1-pool-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 10px; }
      .p1-pool-it { background: rgba(11, 17, 34, 0.88); border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 9px; padding: 5px 3px; text-align: center; font-size: 9px; font-weight: 800; color: #e2e8f0; }

      /* D. 開服慶典 6 宮格活動牆 */
      .p1-hub-panel { background: radial-gradient(circle at 50% 15%, #1e3a8a 0%, #111938 48%, #070b18 100%); border-color: rgba(125, 211, 252, 0.65); padding: 15px 12px 15px; }
      .p1-hub-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
      .p1-hub-card {
        position: relative; height: 92px; border-radius: 14px; overflow: hidden; cursor: pointer;
        border: 1.5px solid rgba(245, 208, 118, 0.48); padding: 10px; text-align: left;
        display: flex; flex-direction: column; justify-content: space-between;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55); transition: transform 0.14s;
      }
      .p1-hub-card:active { transform: scale(0.96); }
      .p1-hub-card.wide { grid-column: span 2; height: 82px; }
      .p1-hub-bg-ico { position: absolute; right: 8px; bottom: -2px; font-size: 44px; opacity: 0.28; pointer-events: none; }
      .p1-hub-t { position: relative; z-index: 2; font-size: 13.5px; font-weight: 900; color: #fffbeb; text-shadow: 0 2px 6px #000; }
      .p1-hub-s { position: relative; z-index: 2; font-size: 9.5px; font-weight: 700; color: #e2e8f0; }
      .p1-hub-cd { position: relative; z-index: 2; font-size: 8.5px; font-weight: 800; color: #fde68a; background: rgba(0,0,0,0.45); padding: 1px 6px; border-radius: 99px; width: fit-content; }

      /* E. 商業儲值＆基金＆累儲＆三檔免費補給殿堂 */
      .p1-shop-panel { height: 89dvh; background: linear-gradient(180deg, #1b1734 0%, #0c1020 55%, #060913 100%); padding: 13px 12px 14px; }
      .p1-pack-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
      .p1-pack-tile {
        position: relative; border-radius: 14px; padding: 10px 8px; text-align: center; cursor: pointer;
        background: linear-gradient(180deg, rgba(28, 36, 66, 0.92), rgba(11, 15, 28, 0.96));
        border: 1.5px solid rgba(245, 208, 118, 0.42); display: flex; flex-direction: column; justify-content: space-between; gap: 5px;
      }
      .p1-pack-ribbon { position: absolute; top: 0; left: 0; background: linear-gradient(90deg, #e11d48, #d97706); color: #fffbeb; font-size: 8.5px; font-weight: 900; padding: 2px 7px; border-radius: 12px 0 9px 0; }
      .p1-fund-row {
        display: grid; grid-template-columns: 54px 1fr 1fr; gap: 6px; align-items: center;
        background: rgba(14, 20, 38, 0.88); border: 1px solid rgba(245, 208, 118, 0.24);
        border-radius: 11px; padding: 7px 8px; margin-bottom: 6px;
      }
      .p1-fund-btn {
        border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 8px; padding: 6px 4px;
        background: rgba(20, 28, 50, 0.9); color: #e2e8f0; font-size: 9.5px; font-weight: 800; cursor: pointer; text-align: center;
      }
      .p1-fund-btn.ready { background: linear-gradient(135deg, #10b981, #047857); border-color: #a7f3d0; color: #fff; }
      .p1-fund-btn.vip-ready { background: linear-gradient(135deg, #f5d076, #c6923a); border-color: #fffbeb; color: #1f1305; }
      .p1-fund-btn.done { opacity: 0.48; cursor: default; }
      .p1-free-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
      .p1-free-card {
        border-radius: 12px; padding: 8px 6px; text-align: center;
        background: linear-gradient(180deg, rgba(6, 78, 59, 0.55), rgba(14, 20, 36, 0.95));
        border: 1.5px solid rgba(52, 211, 153, 0.5); display: flex; flex-direction: column; justify-content: space-between; gap: 4px;
      }
      .p1-free-card.done { opacity: 0.52; border-color: rgba(148, 163, 184, 0.25); }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 2. 注入大廳與核心彈窗 ==================== */
  function injectDOM() {
    const app = document.querySelector('.app');
    if (!app || document.getElementById('p1Lobby')) return;

    const motesHtml = Array.from({ length: 14 }, (_, i) => {
      const left = (i * 7.3 + 4) % 94;
      const sz = 2.5 + (i % 4) * 1.3;
      const dur = 6 + (i % 5) * 1.9;
      const delay = -(i * 0.85);
      const dx = (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 8);
      return `<i class="p1-mote" style="left:${left}%;width:${sz}px;height:${sz}px;animation-duration:${dur}s;animation-delay:${delay}s;--dx:${dx}px;"></i>`;
    }).join('');

    const lobby = document.createElement('div');
    lobby.id = 'p1Lobby';
    lobby.innerHTML = `
      <!-- 雙層靜態交叉淡出背景 ＋ 動態背景影片 -->
      <div class="p1-bg-layer" id="p1BgA"></div>
      <div class="p1-bg-layer" id="p1BgB"></div>
      <video class="p1-bg-vid" id="p1BgVid" playsinline webkit-playsinline muted loop preload="auto"></video>
      <div class="p1-bg-overlay" id="p1BgOverlay"></div>
      <div class="p1-motes" id="p1Motes">${motesHtml}</div>

      <!-- 人物舞台：雙軌 MP4 動畫 ＋ 2.5D 高清立繪 -->
      <div class="p1-hero-stage" id="p1HeroStage">
        <div class="p1-hero-aura" id="p1HeroAura"></div>
        <img class="p1-hero-img" id="p1LobbyHeroImg" src="" alt="" />
        <div class="p1-lobby-vid-wrap" id="p1LobbyVidWrap">
          <video class="p1-lobby-vid" id="p1LobbyVidA" playsinline webkit-playsinline muted loop preload="auto"></video>
          <video class="p1-lobby-vid" id="p1LobbyVidB" playsinline webkit-playsinline muted preload="auto"></video>
        </div>
      </div>

      <div class="p1-top">
        <div class="p1-top-row">
          <div class="p1-prof" onclick="openModal('serverModal')">
            <div class="p1-lv-badge">
              <span class="p1-lv-num" id="p1LvNum">1</span>
              <span class="p1-lv-lbl">LEVEL</span>
            </div>
            <div class="p1-prof-info">
              <div class="p1-prof-line1">
                <span class="p1-srv" id="p1Srv">S1</span>
                <span class="p1-name" id="p1Name">指揮官</span>
                <span class="p1-vip" id="p1Vip">V0</span>
              </div>
              <div class="p1-cp">⚔️ <span id="p1Cp">0</span></div>
            </div>
          </div>
          <div class="p1-res-grp">
            <div class="p1-res-pill" style="color:#67e8f9" onclick="P1UI.openShop('recharge')">
              💎 <span id="p1Dia">0</span><span class="p1-plus">+</span>
            </div>
            <button class="p1-gm-btn" id="p1GmBtn" onclick="openModal('gmModal')">👑GM</button>
            <button class="p1-icon-btn" onclick="openModal('audioModal')">🔊</button>
            <button class="p1-icon-btn" onclick="syncCloud(true)">☁️</button>
          </div>
        </div>
        <div class="p1-chat-strip" onclick="openModal('chatModal')">
          <span class="p1-chat-tag">💬 [世界]</span>
          <span class="p1-chat-txt" id="p1ChatPreview">點擊進入跨服聊天廣場...</span>
        </div>
      </div>

      <div class="p1-mid">
        <div class="p1-left-col">
          <div class="p1-banner-mini" id="p1MiniBanner" onclick="P1UI.clickMiniBanner()">
            <img id="p1MiniGachaImg" src="" alt="" />
            <div class="p1-bm-title" id="p1BmTitle">在線領豪禮</div>
            <div class="p1-bm-sub" id="p1BmSub">滿20分送鑽＋神域幣</div>
            <div class="p1-bm-dots" id="p1BmDots"><i class="on"></i><i></i><i></i></div>
            <span class="red-dot" id="p1DotOnline" style="top:3px;right:3px;"></span>
          </div>
          <div class="p1-act-grid">
            <button class="p1-act-item" onclick="P1UI.openSign('sign')">
              <div class="p1-act-orb gold">🎁<span class="red-dot" id="p1DotSign"></span></div>
              <span class="p1-act-lbl">簽到活躍</span>
              <span class="p1-act-cd">累簽領箱</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openWheel()">
              <div class="p1-act-orb teal">🎰<span class="red-dot" id="p1DotWheel"></span></div>
              <span class="p1-act-lbl">神域饋贈</span>
              <span class="p1-act-cd" id="p1CdWheel">免費抽獎</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openLaunch()">
              <div class="p1-act-orb pink">🎉<span class="red-dot" id="p1DotHub"></span></div>
              <span class="p1-act-lbl">開服慶典</span>
              <span class="p1-act-cd" id="p1CdLaunch">活動總覽</span>
            </button>
            <button class="p1-act-item" onclick="openModal('dungeonModal')">
              <div class="p1-act-orb blue">🏰<span class="red-dot" id="p1DotDungeon"></span></div>
              <span class="p1-act-lbl">資源副本</span>
              <span class="p1-act-cd" id="p1DungTk">門票充足</span>
            </button>
          </div>
        </div>

        <div class="p1-right-col">
          <button class="p1-rbtn" onclick="P1UI.openShop('recharge')"><span class="ri">💎</span><span class="rl">儲值</span><span class="red-dot" id="p1DotShop"></span></button>
          <button class="p1-rbtn" onclick="openModal('rankModal')"><span class="ri">🏆</span><span class="rl">排行</span></button>
          <button class="p1-rbtn" onclick="openModal('pvpModal')"><span class="ri">⚔️</span><span class="rl">競技</span><span class="red-dot" id="p1DotPvp"></span></button>
          <button class="p1-rbtn" onclick="openModal('guildModal')"><span class="ri">🛡️</span><span class="rl">公會</span><span class="red-dot" id="p1DotGuild"></span></button>
          <button class="p1-rbtn pink" onclick="openInteractModal()"><span class="ri">💖</span><span class="rl">互動</span></button>
        </div>
      </div>

      <!-- 動態/立繪 ＆ 換景微調膠囊（偵測到素材自動顯示） -->
      <div class="p1-stage-pills">
        <button class="p1-stage-pill" id="p1BgSwitchBtn" onclick="event.stopPropagation();P1UI.cycleLobbyBg()">🌄 切景</button>
        <button class="p1-stage-pill active" id="p1AnimToggleBtn" onclick="event.stopPropagation();P1UI.toggleLobbyAnim()">🎬 動態</button>
      </div>

      <div class="p1-hero-bubble" id="p1HeroBubble"></div>

      <div class="p1-bottom">
        <div class="p1-nav-left">
          <button class="p1-nav-tab" onclick="P1UI.openHeroGallery()"><span class="ni">👑</span><span>女武神</span><span class="red-dot" id="p1DotHero"></span></button>
          <button class="p1-nav-tab" onclick="openModal('upgradeModal')"><span class="ni">💪</span><span>強化</span></button>
          <button class="p1-nav-tab" onclick="openModal('petModal')"><span class="ni">🐾</span><span>寵物</span><span class="red-dot" id="p1DotPet"></span></button>
          <button class="p1-nav-tab" onclick="openModal('gachaModal')"><span class="ni">✨</span><span>召喚</span></button>
        </div>
        <button class="p1-afk-btn" id="p1AfkBtn" onclick="P1UI.openAfk()">
          <span class="p1-afk-ico">🎁</span>
          <span class="p1-afk-time" id="p1AfkTime">00:00:00</span>
          <span class="red-dot" id="p1DotAfk"></span>
        </button>
        <button class="p1-battle-cta" onclick="P1UI.enterBattle()">
          <div class="p1-cta-orb">⚔️</div>
          <div class="p1-cta-txt">
            <div class="p1-cta-main">進入戰場</div>
            <div class="p1-cta-sub" id="p1StageProgress">1-1｜🔮0</div>
          </div>
        </button>
      </div>
    `;
    app.appendChild(lobby);

    const stageWrap = document.getElementById('stageWrap');
    if (stageWrap && !document.getElementById('p1BackLobbyBtn')) {
      const backBtn = document.createElement('button');
      backBtn.id = 'p1BackLobbyBtn';
      backBtn.innerHTML = '🏛️ 返回大廳';
      backBtn.onclick = (e) => { e.stopPropagation(); window.P1UI.enterLobby(); };
      stageWrap.appendChild(backBtn);
    }

    const modalsWrap = document.createElement('div');
    modalsWrap.innerHTML = `
      <div id="p1RewardOverlay" onclick="P1UI.closeReward()">
        <div class="p1-rew-box">
          <div class="p1-rew-head" id="p1RewTitle">✦ 恭喜獲得 ✦</div>
          <div class="p1-rew-grid" id="p1RewGrid"></div>
          <div style="font-size:11px;color:#cbd5e1;letter-spacing:1px;">點擊任意位置關閉</div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1AfkModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-sign-panel" style="max-width:390px;">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;margin-bottom:10px;">
            <div class="p1-gold-title" style="font-size:20px;">🎁 掛機秘寶箱</div>
            <div style="font-size:11px;color:#fde68a;margin-top:3px;" id="p1AfkModalSub">已累積：00:00:00（最高儲存 12 小時）</div>
          </div>
          <div id="p1AfkLootBody"></div>
          <button class="p1-gold-cta" id="p1AfkClaimBtn" style="margin-top:10px;" onclick="P1UI.claimAfk()">✨ 立即領取全部掛機收益</button>
        </div>
      </div>

      <div class="modal p1-modal" id="p1OnlineModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-wheel-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;margin-bottom:10px;">
            <div class="p1-gold-title" style="font-size:20px;">⏱️ 今日在線福利</div>
            <div style="font-size:11px;color:#bae6fd;margin-top:2px;" id="p1OnlineSub">今日已累計在線：0 分鐘</div>
          </div>
          <div class="p1-scroll" id="p1OnlineBody"></div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1SignModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-sign-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <img class="p1-sign-bg-hero" id="p1SignHeroImg" src="" alt="" />
          <div style="position:relative;z-index:3;text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title">✦ 簽到與每日活躍 ✦</div>
          </div>
          <div class="p1-seg-tabs" style="position:relative;z-index:3;">
            <button class="p1-seg-btn active" id="p1TabSign" onclick="P1UI.switchSignTab('sign')">🎁 七日與累簽</button>
            <button class="p1-seg-btn" id="p1TabAct" onclick="P1UI.switchSignTab('active')">🔥 每日活躍寶箱</button>
          </div>
          <div class="p1-scroll" id="p1SignBody" style="position:relative;z-index:3;"></div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1HeroModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-hero-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;padding-right:34px;">
            <span class="p1-gold-title" style="font-size:16.5px;">👑 女武神殿堂</span>
            <div class="p1-seg-tabs" style="margin:0;flex:1;">
              <button class="p1-seg-btn active" id="p1HgTabGal" onclick="P1UI.switchHeroTab('gallery')">⚡ 鑑賞出戰</button>
              <button class="p1-seg-btn" id="p1HgTabCodex" onclick="P1UI.switchHeroTab('codex')">📖 圖鑑領鑽</button>
            </div>
          </div>
          <div id="p1HgGalleryPane" style="display:flex;flex-direction:column;flex:1;min-height:0;">
            <div class="p1-hg-stage" id="p1HgStage">
              <div class="p1-hg-tl" id="p1HgTL"></div>
              <div class="p1-hg-tr" id="p1HgTR"></div>
              <img class="p1-hg-art" id="p1HgArt" src="" alt="" />
            </div>
            <div class="p1-hg-info" id="p1HgInfo"></div>
            <div class="p1-hg-strip" id="p1HgStrip"></div>
          </div>
          <div id="p1HgCodexPane" class="p1-scroll" style="display:none;"></div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1WheelModal" onclick="if(event.target===this)P1UI.closeWheel()">
        <div class="p1-panel p1-wheel-panel">
          <button class="p1-x" onclick="P1UI.closeWheel()">✕</button>
          <div style="text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title" style="font-size:20px;">🎰 神域饋贈・秘寶輪盤</div>
            <div style="font-size:11px;color:#bae6fd;margin-top:2px;">完成任務免費領代幣｜持有：<b style="color:#fef08a;" id="p1WheelCoins">🪙 0</b></div>
          </div>
          <div class="p1-seg-tabs">
            <button class="p1-seg-btn active" id="p1WTabSpin" onclick="P1UI.switchWheelTab('spin')">🎰 神域贈禮</button>
            <button class="p1-seg-btn" id="p1WTabTask" onclick="P1UI.switchWheelTab('task')">📋 神域任務領幣</button>
          </div>
          <div class="p1-scroll" id="p1WheelBody"></div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1LaunchModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-hub-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;">
            <div class="p1-gold-title" style="font-size:21px;">🎉 開服慶典大放送</div>
            <div style="font-size:10.5px;color:#bae6fd;margin-top:2px;" id="p1LaunchCd">活動剩餘時間：12d22h</div>
          </div>
          <div class="p1-hub-grid" id="p1HubGrid"></div>
        </div>
      </div>

      <div class="modal p1-modal" id="p1ShopModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-shop-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title" style="font-size:18.5px;">💎 VIP 儲值 ＆ 福利補給殿堂</div>
          </div>
          <div class="p1-seg-tabs">
            <button class="p1-seg-btn active" id="p1ShTabRech" onclick="P1UI.switchShopTab('recharge')">💎儲值</button>
            <button class="p1-seg-btn" id="p1ShTabFund" onclick="P1UI.switchShopTab('fund')">📈基金</button>
            <button class="p1-seg-btn" id="p1ShTabCum" onclick="P1UI.switchShopTab('cum')">🔥累儲</button>
            <button class="p1-seg-btn" id="p1ShTabFree" onclick="P1UI.switchShopTab('free')">🎁補給</button>
            <button class="p1-seg-btn" id="p1ShTabCode" onclick="P1UI.switchShopTab('code')">🔑序號</button>
          </div>
          <div class="p1-scroll" id="p1ShopBody"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modalsWrap);

    bindLobbyVideoEvents();
    bindLobbyStageTap();
  }

  /* ==================== 3. V3.1 人物動畫 ＆ 背景自動抓取替換引擎 ==================== */
  function isLobbyVisibleAndActive() {
    return P1.inLobby && !(window.G && G.modalOpen) && document.visibilityState === 'visible';
  }

  function getLobbyVideos() {
    return [document.getElementById('p1LobbyVidA'), document.getElementById('p1LobbyVidB')];
  }

  function pauseLobbyMedia() {
    const [vA, vB] = getLobbyVideos();
    [vA, vB, document.getElementById('p1BgVid')].forEach(v => {
      if (v) { try { v.pause(); } catch {} }
    });
  }

  function resumeLobbyMedia() {
    if (!isLobbyVisibleAndActive()) { pauseLobbyMedia(); return; }
    const [vA, vB] = getLobbyVideos();
    const bgVid = document.getElementById('p1BgVid');

    if (P1.hasLobbyVideo && P1.animMode === 'video') {
      const actV = (P1.lobbyVidState === 'react' && vB && P1.lobbyReactUrl) ? vB : vA;
      if (actV && actV.getAttribute('src')) actV.play().catch(() => {});
      if (bgVid) { try { bgVid.pause(); } catch {} }
    } else if (P1.bgCurrentIsVideo && bgVid && bgVid.getAttribute('src')) {
      bgVid.play().catch(() => {});
    }
  }

  function applyLobbyAnimVisualState() {
    const wrap = document.getElementById('p1LobbyVidWrap');
    const img = document.getElementById('p1LobbyHeroImg');
    const toggleBtn = document.getElementById('p1AnimToggleBtn');
    const useVid = P1.hasLobbyVideo && P1.animMode === 'video';

    if (wrap) wrap.classList.toggle('on', useVid);
    if (img) img.classList.toggle('vid-hidden', useVid);
    if (toggleBtn) {
      toggleBtn.classList.toggle('show', P1.hasLobbyVideo);
      toggleBtn.classList.toggle('active', useVid);
      toggleBtn.textContent = useVid ? '🎬 動態' : '🖼️ 立繪';
    }
    if (useVid) resumeLobbyMedia();
    else {
      const [vA, vB] = getLobbyVideos();
      [vA, vB].forEach(v => { if (v) { try { v.pause(); } catch {} } });
      resumeLobbyMedia(); // 若背景本身是動態 MP4，立繪模式下恢復播背景影片
    }
  }

  function bindLobbyVideoEvents() {
    const [vA, vB] = getLobbyVideos();
    if (!vB || vB.__p1Bound) return;
    vB.__p1Bound = true;
    const backToBase = () => {
      if (P1.lobbyVidState !== 'react' || P1.lobbyVidSwitching) return;
      P1.lobbyVidSwitching = true;
      if (vA && isLobbyVisibleAndActive()) vA.play().catch(() => {});
      vB.classList.remove('active');
      if (vA) vA.classList.add('active');
      P1.lobbyVidState = 'base';
      setTimeout(() => {
        try { vB.pause(); vB.currentTime = 0; } catch {}
        P1.lobbyVidSwitching = false;
      }, 340);
    };
    vB.addEventListener('timeupdate', () => {
      if (P1.lobbyVidState !== 'react' || P1.lobbyVidSwitching) return;
      if (performance.now() - P1.lobbyReactStartTs < 700 || vB.currentTime < 0.4) return;
      if (vB.duration && isFinite(vB.duration) && vB.duration > 0.7 && (vB.duration - vB.currentTime) <= 0.25) backToBase();
    });
    vB.addEventListener('ended', backToBase);
  }

  async function triggerLobbyReactVideo() {
    if (!P1.hasLobbyVideo || P1.animMode !== 'video' || !P1.lobbyReactUrl || P1.lobbyVidState === 'react' || P1.lobbyVidSwitching) return;
    const [vA, vB] = getLobbyVideos();
    if (!vA || !vB) return;
    P1.lobbyVidSwitching = true;
    try { vB.pause(); vB.currentTime = 0; } catch {}
    P1.lobbyReactStartTs = performance.now();
    try { await vB.play(); } catch { P1.lobbyVidSwitching = false; return; }
    vB.classList.add('active');
    P1.lobbyVidState = 'react';
    setTimeout(() => {
      if (P1.lobbyVidState === 'react') { try { vA.pause(); } catch {} }
      P1.lobbyVidSwitching = false;
    }, 340);
  }

  async function syncLobbyHeroAnimation(hid, sid) {
    const prefix = sid || hid;
    if (!prefix || P1.heroMediaKey === prefix) return;
    P1.heroMediaKey = prefix;
    const seq = ++P1.heroMediaSeq;

    // 同步角色氛圍色與光點顏色
    const prof = HERO_PROFILE[hid] || { col: '#f5d076', spark: '✨' };
    const sk = sid && typeof getSkinInfo === 'function' ? getSkinInfo(sid) : null;
    const auraCol = (sk && sk.aura) || prof.col;
    const lobbyEl = document.getElementById('p1Lobby');
    if (lobbyEl) {
      lobbyEl.style.setProperty('--p1-mote-col', auraCol);
      lobbyEl.style.setProperty('--p1-aura-col', `${auraCol}55`);
      lobbyEl.style.setProperty('--p1-tint', `${auraCol}33`);
    }

    let info = P1.vidCache[prefix];
    if (!info) {
      const [vLobby, vIdle, vDance, vHeart, vShy] = await Promise.all([
        checkMedia(`video/${prefix}_lobby.mp4`),
        checkMedia(`video/${prefix}_idle.mp4`),
        checkMedia(`video/${prefix}_dance.mp4`),
        checkMedia(`video/${prefix}_heart.mp4`),
        checkMedia(`video/${prefix}_shy.mp4`)
      ]);
      const base = vLobby ? `video/${prefix}_lobby.mp4`
        : (vIdle ? `video/${prefix}_idle.mp4`
        : (vDance ? `video/${prefix}_dance.mp4` : ''));
      let react = vHeart ? `video/${prefix}_heart.mp4`
        : (vShy ? `video/${prefix}_shy.mp4`
        : ((vLobby || vIdle) && vDance ? `video/${prefix}_dance.mp4` : ''));
      if (react === base) react = '';
      info = { base, react };
      P1.vidCache[prefix] = info;
    }

    if (seq !== P1.heroMediaSeq) return;
    const [vA, vB] = getLobbyVideos();
    P1.lobbyBaseUrl = info.base;
    P1.lobbyReactUrl = info.react;
    P1.hasLobbyVideo = !!info.base;
    P1.lobbyVidState = 'base';
    P1.lobbyVidSwitching = false;

    if (!info.base) {
      [vA, vB].forEach(v => { if (v) { try { v.pause(); } catch {} v.classList.remove('active'); } });
      applyLobbyAnimVisualState();
      return;
    }

    if (vA) {
      vA.muted = true; vA.playsInline = true; vA.loop = true;
      if (vA.getAttribute('data-src') !== info.base) {
        vA.setAttribute('data-src', info.base);
        vA.src = info.base;
        vA.load();
      }
      vA.classList.add('active');
    }
    if (vB) {
      vB.muted = true; vB.playsInline = true; vB.loop = false;
      vB.classList.remove('active');
      if (info.react) {
        if (vB.getAttribute('data-src') !== info.react) {
          vB.setAttribute('data-src', info.react);
          vB.src = info.react;
          vB.load();
        }
      } else {
        vB.removeAttribute('src'); vB.removeAttribute('data-src');
      }
    }
    applyLobbyAnimVisualState();
  }

  async function scanGenericBgPool() {
    if (P1.bgPool !== null) return P1.bgPool;
    const pool = [];
    const main = await findFirstMedia(['bg/lobby.mp4', 'bg/lobby.webp', 'bg/lobby.jpg', 'bg/lobby.png']);
    if (main) pool.push(main);

    // 依序探測 bg/lobby_1 ~ bg/lobby_6（遇到空號即止，避免無效請求）
    for (let i = 1; i <= 6; i++) {
      const f = await findFirstMedia([`bg/lobby_${i}.webp`, `bg/lobby_${i}.jpg`, `bg/lobby_${i}.png`, `bg/lobby_${i}.mp4`]);
      if (f) pool.push(f);
      else break;
    }
    // 相容 bg/bg1 ~ bg/bg6 命名
    if (pool.length <= 1) {
      for (let i = 1; i <= 6; i++) {
        const f = await findFirstMedia([`bg/bg${i}.webp`, `bg/bg${i}.jpg`, `bg/bg${i}.png`]);
        if (f) pool.push(f);
        else break;
      }
    }
    P1.bgPool = pool;
    return pool;
  }

  function applyLobbyBgAsset(url, isCustom) {
    if (!url || P1.bgCurrentUrl === url) return;
    P1.bgCurrentUrl = url;
    const isVid = isVideoPath(url);
    P1.bgCurrentIsVideo = isVid;
    const bgA = document.getElementById('p1BgA');
    const bgB = document.getElementById('p1BgB');
    const bgVid = document.getElementById('p1BgVid');

    if (isVid && bgVid) {
      bgVid.muted = true; bgVid.playsInline = true; bgVid.loop = true;
      if (bgVid.getAttribute('data-src') !== url) {
        bgVid.setAttribute('data-src', url);
        bgVid.src = url;
        bgVid.load();
      }
      bgVid.classList.add('on');
      if (bgA) bgA.classList.remove('on');
      if (bgB) bgB.classList.remove('on');
      resumeLobbyMedia();
      return;
    }

    if (bgVid) { try { bgVid.pause(); } catch {} bgVid.classList.remove('on'); }
    const nextLayer = P1.bgActiveLayer === 'A' ? bgB : bgA;
    const prevLayer = P1.bgActiveLayer === 'A' ? bgA : bgB;
    P1.bgActiveLayer = P1.bgActiveLayer === 'A' ? 'B' : 'A';
    if (nextLayer) {
      nextLayer.style.backgroundImage = `url('${url}')`;
      nextLayer.classList.toggle('custom', !!isCustom);
      nextLayer.classList.toggle('fallback', !isCustom);
      // 預載完成後再淡入避免閃屏
      const pre = new Image();
      pre.onload = () => {
        nextLayer.classList.add('on');
        if (prevLayer) prevLayer.classList.remove('on');
      };
      pre.onerror = () => {
        nextLayer.classList.add('on');
        if (prevLayer) prevLayer.classList.remove('on');
      };
      pre.src = url;
    }
  }

  async function syncLobbyBackground(hid, sid, stage) {
    const themeIdx = (((Number(stage) || 1) - 1) % 4) + 1;
    const key = `${hid}_${sid || ''}_t${themeIdx}_${P1.bgPoolIdx}`;
    if (P1.bgKey === key) return;
    P1.bgKey = key;
    const seq = ++P1.bgSeq;

    // 1. 時裝專屬背景
    let chosen = '';
    let fromPool = false;
    if (sid) {
      if (P1.bgCache[sid] === undefined) {
        P1.bgCache[sid] = await findFirstMedia([`bg/${sid}.mp4`, `bg/${sid}.webp`, `bg/${sid}.jpg`, `bg/${sid}.png`]);
      }
      chosen = P1.bgCache[sid];
    }
    // 2. 角色專屬背景
    if (!chosen && hid) {
      if (P1.bgCache[hid] === undefined) {
        P1.bgCache[hid] = await findFirstMedia([`bg/${hid}.mp4`, `bg/${hid}.webp`, `bg/${hid}.jpg`, `bg/${hid}.png`]);
      }
      chosen = P1.bgCache[hid];
    }
    // 3. 大廳通用背景池（支援多張自動輪播）
    const pool = await scanGenericBgPool();
    if (!chosen && pool.length > 0) {
      chosen = pool[P1.bgPoolIdx % pool.length];
      fromPool = true;
    }
    // 4. 關卡區域主題背景
    if (!chosen) {
      const sKey = 'stage_' + themeIdx;
      if (P1.bgCache[sKey] === undefined) {
        P1.bgCache[sKey] = await findFirstMedia([`bg/${sKey}.webp`, `bg/${sKey}.jpg`, `bg/${sKey}.png`]);
      }
      chosen = P1.bgCache[sKey];
    }

    if (seq !== P1.bgSeq) return;
    const switchBtn = document.getElementById('p1BgSwitchBtn');
    if (switchBtn) switchBtn.classList.toggle('show', fromPool && pool.length > 1);

    if (chosen) applyLobbyBgAsset(chosen, true);
    else {
      const fb = (window.ART_ASSETS && ART_ASSETS.bgLava) || '';
      if (fb) applyLobbyBgAsset(fb, false);
    }
  }

  function spawnLobbySparks(clientX, clientY, hid) {
    const stage = document.getElementById('p1HeroStage');
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    const prof = HERO_PROFILE[hid] || { spark: '✨' };
    const syms = ['💖', prof.spark, '✨', '💕'];
    for (let i = 0; i < 7; i++) {
      const sp = document.createElement('span');
      sp.className = 'p1-spark';
      sp.textContent = syms[i % syms.length];
      const ang = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.5;
      const dist = 36 + Math.random() * 44;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.setProperty('--sx', `${(Math.cos(ang) * dist).toFixed(1)}px`);
      sp.style.setProperty('--sy', `${(Math.sin(ang) * dist - 34).toFixed(1)}px`);
      stage.appendChild(sp);
      setTimeout(() => sp.remove(), 800);
    }
  }

  function bindLobbyStageTap() {
    const heroStage = document.getElementById('p1HeroStage');
    if (!heroStage) return;
    heroStage.addEventListener('click', (e) => {
      if (!window.G || !G.ready || !G.data) return;
      if (typeof initAudio === 'function') initAudio();
      const hid = G.data.activeHero || 'H1';
      const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
      spawnLobbySparks(e.clientX, e.clientY, hid);

      if (P1.hasLobbyVideo && P1.animMode === 'video') {
        triggerLobbyReactVideo();
      } else {
        const img = document.getElementById('p1LobbyHeroImg');
        if (img && !img.classList.contains('fullbleed')) {
          img.classList.remove('spring-hit');
          void img.offsetWidth;
          img.classList.add('spring-hit');
          setTimeout(() => img.classList.remove('spring-hit'), 540);
        }
      }

      const sk = sid && typeof getSkinInfo === 'function' ? getSkinInfo(sid) : null;
      const vp = (window.HERO_VOICES && HERO_VOICES[hid]) || { idle: '指揮官，隨時準備出發！' };
      const line = (sk && sk.idle) || vp.idle;
      const bub = document.getElementById('p1HeroBubble');
      if (bub) {
        bub.textContent = `「${line}」`; bub.classList.add('show');
        clearTimeout(P1.bubbleTimer); P1.bubbleTimer = setTimeout(() => bub.classList.remove('show'), 3600);
      }
      heroStage.classList.add('speaking');
      if (typeof speakHeroLine === 'function') {
        speakHeroLine(hid, line, 'idle', 0, sid, () => heroStage.classList.remove('speaking'));
      } else {
        setTimeout(() => heroStage.classList.remove('speaking'), 2400);
      }
    });
  }

  /* ==================== 4. 大廳同步與舊彈窗接管 ==================== */
  function renderMiniBanner() {
    const b = MINI_BANNERS[P1.bannerIdx % MINI_BANNERS.length];
    const box = document.getElementById('p1MiniBanner');
    const t = document.getElementById('p1BmTitle'), s = document.getElementById('p1BmSub'), dots = document.getElementById('p1BmDots');
    if (box) box.style.background = b.grad;
    if (t) t.textContent = b.title;
    if (s) s.textContent = b.sub;
    if (dots) dots.innerHTML = MINI_BANNERS.map((_, i) => `<i class="${i === P1.bannerIdx ? 'on' : ''}"></i>`).join('');
  }

  function syncLobbyHUD() {
    if (!window.G || !G.ready || !G.data) return;
    const d = G.data, m = getMeta();
    const st = typeof calcDerived === 'function' ? calcDerived() : { cp: 0, vipLv: 0 };
    const inf = typeof isInf === 'function' && isInf();
    const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
    const setDot = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('show', !!on); };

    set('p1LvNum', typeof fmt === 'function' ? fmt(d.lv) : d.lv);
    set('p1Srv', d.serverId || 'S1');
    set('p1Name', d.name || '指揮官');
    set('p1Cp', typeof fmt === 'function' ? fmt(st.cp) : st.cp);
    set('p1Dia', inf ? '∞' : (typeof fmt === 'function' ? fmt(d.diamonds) : d.diamonds));

    const gmBtn = document.getElementById('p1GmBtn');
    if (gmBtn) gmBtn.style.display = G.isAdmin ? 'flex' : 'none';

    const vipEl = document.getElementById('p1Vip');
    if (vipEl) { vipEl.style.display = st.vipLv > 0 ? 'inline-block' : 'none'; vipEl.textContent = 'V' + st.vipLv; }

    const ticker = document.getElementById('tickerText');
    if (ticker && ticker.textContent) set('p1ChatPreview', ticker.textContent);

    const chestTxt = inf ? '∞' : (typeof fmt === 'function' ? fmt(d.chests) : d.chests);
    set('p1StageProgress', `${d.stage}-${d.wave}｜🔮${chestTxt}`);

    const afk = calcAfkLoot();
    set('p1AfkTime', afk.timeStr);
    const afkBtn = document.getElementById('p1AfkBtn');
    if (afkBtn) afkBtn.classList.toggle('glow', afk.ready);
    setDot('p1DotAfk', afk.ready);

    const rem = Math.max(0, P1.eventEndTs - Date.now());
    set('p1CdLaunch', fmtCountdown(rem));
    set('p1LaunchCd', `活動剩餘時間：${fmtCountdown(rem)}`);
    set('p1CdWheel', (m.wheelCoins || 0) > 0 ? `🪙${m.wheelCoins} 可抽` : '任務領幣');

    const tk = d.tickets || {};
    const totalTk = (tk.gold || 0) + (tk.dia || 0) + (tk.chest || 0);
    set('p1DungTk', inf ? '🎫∞' : `🎫剩${totalTk}張`);

    // 自動同步角色立繪、人物動態動畫與背景替換
    const hid = d.activeHero || 'H1';
    const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
    const heroUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(hid) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[hid]) || '');
    const heroImg = document.getElementById('p1LobbyHeroImg');
    if (heroImg && heroUrl && heroImg.getAttribute('data-url') !== heroUrl) {
      heroImg.setAttribute('data-url', heroUrl);
      heroImg.src = heroUrl;
      heroImg.classList.toggle('fullbleed', /^data:image\/jpeg/i.test(heroUrl) || /\.jpe?g(\?|$)/i.test(heroUrl));
    }
    syncLobbyHeroAnimation(hid, sid);
    syncLobbyBackground(hid, sid, d.stage);

    const gachaMini = document.getElementById('p1MiniGachaImg');
    const gUrl = (window.HERO_IMG_MAP && (HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9)) || '';
    if (gachaMini && gUrl && !gachaMini.getAttribute('src')) gachaMini.src = gUrl;

    const ownedCnt = Object.keys(d.heroes || {}).length;
    setDot('p1DotOnline', hasOnlineNotice());
    setDot('p1DotSign', !d.dailySigned || hasSignMilestoneNotice() || (typeof hasClaimableDailyAct === 'function' && hasClaimableDailyAct()));
    setDot('p1DotWheel', hasWheelNotice());
    setDot('p1DotHub', hasFundNotice() || hasCumTopupNotice() || (typeof hasClaimableAch === 'function' && hasClaimableAch()));
    setDot('p1DotDungeon', inf || totalTk > 0);
    setDot('p1DotShop', hasFreeSupplyNotice() || hasFundNotice() || hasCumTopupNotice());
    setDot('p1DotPvp', inf || (d.pvpTickets || 0) > 0);
    setDot('p1DotGuild', !!(G.guild && (d.guildDonateDate !== d.dailyDate || (d.guildBossTries || 0) > 0)));
    setDot('p1DotHero', typeof CODEX_MILESTONES !== 'undefined' && CODEX_MILESTONES.some(ms => ownedCnt >= ms.count && !(d.codexClaimed && d.codexClaimed[ms.count])));
    setDot('p1DotPet', typeof PETS !== 'undefined' && !!PETS.find(pt => !(d.pets && d.pets[pt.id]) && (inf || d.gold >= pt.cost)));
  }

  function hookLegacyModals() {
    if (typeof window.openModal !== 'function' || window.__P1_MODAL_HOOKED__) return;
    window.__P1_MODAL_HOOKED__ = true;

    const origOpen = window.openModal;
    window.openModal = function (id) {
      pauseLobbyMedia();
      if (id === 'heroModal') return P1UI.openHeroGallery();
      if (id === 'shopModal') return P1UI.openShop('recharge');
      if (id === 'dailyModal') return P1UI.openSign('active');
      return origOpen.apply(this, arguments);
    };

    if (typeof window.openInteractModal === 'function') {
      const origInt = window.openInteractModal;
      window.openInteractModal = function () {
        pauseLobbyMedia();
        return origInt.apply(this, arguments);
      };
    }

    if (typeof window.closeModals === 'function') {
      const origClose = window.closeModals;
      window.closeModals = function () {
        const res = origClose.apply(this, arguments);
        setTimeout(() => { syncLobbyHUD(); resumeLobbyMedia(); }, 60);
        return res;
      };
    }
  }

  /* ==================== 5. 渲染各系統視窗 ==================== */
  function showRewardPopup(title, items) {
    const ov = document.getElementById('p1RewardOverlay');
    const tEl = document.getElementById('p1RewTitle');
    const gEl = document.getElementById('p1RewGrid');
    if (!ov || !gEl) return;
    if (tEl) tEl.textContent = title || '✦ 恭喜獲得 ✦';
    gEl.innerHTML = items.filter(x => x && x.val).map(x => `
      <div class="p1-rew-card">
        <div class="ri">${x.ico}</div>
        <div class="rv">${x.val}</div>
        <div class="rn">${esc(x.name)}</div>
      </div>`).join('');
    ov.classList.add('open');
  }

  function renderAfkModal() {
    const afk = calcAfkLoot();
    const sub = document.getElementById('p1AfkModalSub');
    if (sub) sub.textContent = `已累積：${afk.timeStr}（最高儲存 12 小時）`;
    document.getElementById('p1AfkLootBody').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;font-size:12px;font-weight:800;">
        <div class="gm-card" style="margin:0;color:#f5d076;text-align:center;">💰 金幣<br><b style="font-size:15px;">+${fmt(afk.gold)}</b></div>
        <div class="gm-card" style="margin:0;color:#67e8f9;text-align:center;">💎 鑽石<br><b style="font-size:15px;">+${fmt(afk.dia)}</b></div>
        <div class="gm-card" style="margin:0;color:#c084fc;text-align:center;">🔮 裝備箱<br><b style="font-size:15px;">+${fmt(afk.chests)}</b></div>
        <div class="gm-card" style="margin:0;color:#e879f9;text-align:center;">💠 覺醒石<br><b style="font-size:15px;">+${fmt(afk.stones)}</b></div>
      </div>`;
    const btn = document.getElementById('p1AfkClaimBtn');
    if (btn) {
      btn.disabled = !afk.ready;
      btn.textContent = afk.ready ? '✨ 一鍵領取全部掛機收益' : '⏳ 累積滿 1 分鐘即可領取';
    }
  }

  function renderOnlineModal() {
    const m = getMeta();
    const mins = Math.floor((m.onlineSec || 0) / 60);
    const sub = document.getElementById('p1OnlineSub');
    if (sub) sub.textContent = `今日已累計在線：${mins} 分 ${m.onlineSec % 60} 秒`;
    document.getElementById('p1OnlineBody').innerHTML = ONLINE_REWARDS.map(r => {
      const done = m.onlineSec >= r.sec, claimed = !!m.onlineClaimed[r.sec];
      const parts = [`💎+${r.dia}`];
      if (r.chests) parts.push(`🔮+${r.chests}箱`);
      if (r.stones) parts.push(`💠+${r.stones}石`);
      if (r.coins) parts.push(`🪙+${r.coins}神域幣`);
      return `<div class="up-row" style="border-color:${done && !claimed ? '#f5d076' : 'rgba(148,163,184,0.22)'};">
        <div>
          <div style="font-size:12.5px;font-weight:800;color:#fef3c7;">⏱️ 在線達 ${r.lbl}</div>
          <div style="font-size:10.5px;color:#7dd3fc;margin-top:2px;">${parts.join('｜')}</div>
        </div>
        <button class="up-btn ${done && !claimed ? 'green' : ''}" ${!done || claimed ? 'disabled' : ''} onclick="P1UI.claimOnline(${r.sec})">${claimed ? '✅已領' : (done ? '領取' : '進行中')}</button>
      </div>`;
    }).join('');
  }

  function renderSignBody() {
    const body = document.getElementById('p1SignBody');
    if (!body || !window.G || !G.data) return;
    const d = G.data, m = getMeta();
    document.getElementById('p1TabSign').classList.toggle('active', P1.signTab === 'sign');
    document.getElementById('p1TabAct').classList.toggle('active', P1.signTab === 'active');
    const heroImg = document.getElementById('p1SignHeroImg');
    if (heroImg && window.HERO_IMG_MAP) heroImg.src = HERO_IMG_MAP.H10 || '';

    if (P1.signTab === 'active') {
      const score = typeof getDailyActScore === 'function' ? getDailyActScore() : 0;
      const chests = typeof DAILY_ACT_CHESTS !== 'undefined' ? DAILY_ACT_CHESTS : [];
      const tasks = typeof DAILY_ACT_TASKS !== 'undefined' ? DAILY_ACT_TASKS : [];
      body.innerHTML = `
        <div class="act-card">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;">
            <span style="color:#7dd3fc;">🔥 今日活躍度進度</span><span style="color:#f5d076;">${score} / 100</span>
          </div>
          <div class="act-bar-track"><div class="act-bar-fill" style="width:${score}%"></div></div>
          <div class="act-chests">
            ${chests.map(c => {
              const claimed = !!(d.dailyActClaimed && d.dailyActClaimed[c.pts]), ready = score >= c.pts && !claimed;
              return `<button class="act-chest-btn ${claimed ? 'done' : (ready ? 'ready' : '')}" ${ready ? '' : 'disabled'} onclick="P1UI.claimActChest(${c.pts})">
                <div>${c.name}</div><div style="font-size:9px;color:#7dd3fc;margin-top:2px;">${claimed ? '✅已領' : `💎${c.dia} 🔮${c.chests}`}</div>
              </button>`;
            }).join('')}
          </div>
        </div>
        ${tasks.map(t => {
          const cur = t.key === 'sign' ? (d.dailySigned ? 1 : 0) : (Number(d.dailyAct && d.dailyAct[t.key]) || 0);
          const ok = cur >= t.target;
          return `<div class="up-row" style="padding:8px 10px;border-color:${ok ? '#10b981' : 'rgba(148,163,184,0.22)'};">
            <div style="font-size:11.5px;font-weight:700;color:${ok ? '#6ee7b7' : '#e2e8f0'};">${t.name} <span style="color:#94a3b8;font-size:10px;">(${Math.min(cur, t.target)}/${t.target})</span></div>
            <span style="font-size:10.5px;font-weight:800;color:${ok ? '#34d399' : '#f5d076'};">${ok ? '✅' : `+${t.pts}點`}</span>
          </div>`;
        }).join('')}`;
      return;
    }

    const rewards = window.DAILY_REWARDS || [];
    const streak = Number(d.loginStreak) || 0, signed = !!d.dailySigned;
    const claimedCount = signed ? (((streak - 1) % 7) + 1) : (streak % 7);
    const todayIdx = signed ? -1 : (streak % 7);
    const makeCard = (r, idx, extraCls) => {
      const isClaimed = idx < claimedCount, isReady = idx === todayIdx, isDay7 = idx === 6;
      const stamp = isClaimed ? '<span class="p1-day-stamp ok">✓ 已領</span>' : (isReady ? '<span class="p1-day-stamp now">今日可領</span>' : '<span class="p1-day-stamp lock">待解鎖</span>');
      return `<div class="p1-day-card ${extraCls} ${isDay7 ? 'day7' : ''} ${isClaimed ? 'claimed' : (isReady ? 'ready' : '')}" onclick="${isReady ? 'P1UI.claimSign()' : ''}">
        <div class="p1-day-num">${r.day}</div>
        <div class="p1-day-ico"><span style="font-size:${isDay7 ? 18 : 15}px;line-height:1;">${isDay7 ? '👑' : '💎'}</span><span class="p1-day-dia">${r.dia}</span></div>
        <div class="p1-day-extra">🔮${r.chests} 💠${r.stones}</div>${stamp}
      </div>`;
    };
    body.innerHTML = `
      <div style="text-align:center;font-size:11px;font-weight:800;color:#fde68a;margin-bottom:10px;">已累計簽到 ${streak} 天・達 5/10/15/20 天再領累簽大箱！</div>
      <div class="p1-sign-row r4">${rewards.slice(0, 4).map((r, i) => makeCard(r, i, i % 2 === 1 ? 'stagger-up' : 'stagger-dn')).join('')}</div>
      <div class="p1-sign-row r3">${rewards.slice(4, 7).map((r, i) => makeCard(r, i + 4, i === 1 ? 'stagger-dn' : 'stagger-up')).join('')}</div>
      <button class="p1-gold-cta" ${signed ? 'disabled' : ''} onclick="P1UI.claimSign()">${signed ? '✅ 今日簽到豪禮已領取' : `✨ 立即領取第 ${(streak % 7) + 1} 日豪禮`}</button>
      <div class="p1-ms-grid">
        ${SIGN_MILESTONES.map(ms => {
          const done = !!m.signMilestones[ms.days], ready = streak >= ms.days && !done;
          return `<button class="p1-ms-btn ${done ? 'done' : (ready ? 'ready' : '')}" ${ready ? '' : 'disabled'} onclick="P1UI.claimSignMilestone(${ms.days})">
            <div>🎁 累簽${ms.days}天</div><div style="color:#fde68a;margin-top:2px;">${done ? '✓已領' : `💎${ms.dia} 🪙${ms.coins}`}</div>
          </button>`;
        }).join('')}
      </div>`;
  }

  function renderHeroGallery() {
    if (!window.G || !G.data) return;
    const d = G.data, heroes = getHeroes(), cap = (G.config && G.config.maxHeroStar) || 999;
    document.getElementById('p1HgTabGal').classList.toggle('active', P1.heroTab === 'gallery');
    document.getElementById('p1HgTabCodex').classList.toggle('active', P1.heroTab === 'codex');
    document.getElementById('p1HgGalleryPane').style.display = P1.heroTab === 'gallery' ? 'flex' : 'none';
    document.getElementById('p1HgCodexPane').style.display = P1.heroTab === 'codex' ? 'block' : 'none';

    if (P1.heroTab === 'codex') {
      const owned = Object.keys(d.heroes || {}).filter(k => d.heroes[k] > 0).length;
      const ms = typeof CODEX_MILESTONES !== 'undefined' ? CODEX_MILESTONES : [];
      document.getElementById('p1HgCodexPane').innerHTML = `
        <div class="toggle-row" style="margin-bottom:9px;">
          <span>🤖 離線自動換最強陣容 <b style="color:#f5d076;font-size:10px;">(上限 ★${fmtStar(cap)})</b></span>
          <input type="checkbox" ${d.autoBestHero !== false ? 'checked' : ''} style="width:18px;height:18px;accent-color:#10b981;" onchange="toggleAutoBestHero(this.checked)" />
        </div>
        <div style="font-size:12px;font-weight:800;color:#f5d076;margin-bottom:8px;">📖 圖鑑收集進度：${owned} / ${heroes.length}</div>` +
        ms.map(m => {
          const done = owned >= m.count, claimed = !!(d.codexClaimed && d.codexClaimed[m.count]);
          return `<div class="up-row" style="border-color:${done && !claimed ? '#f5d076' : 'rgba(148,163,184,0.22)'};">
            <div><div style="font-size:13px;font-weight:800;">${m.title}</div><div style="font-size:11px;color:#7dd3fc;">💎+${m.dia}｜💠+${m.stones}石</div></div>
            <button class="up-btn ${done && !claimed ? 'green' : ''}" ${!done || claimed ? 'disabled' : ''} onclick="P1UI.claimCodex(${m.count})">${claimed ? '✅已領' : (done ? '領取' : `${owned}/${m.count}`)}</button>
          </div>`;
        }).join('');
      return;
    }

    const h = heroes.find(x => x.id === P1.heroViewId) || heroes[heroes.length - 1];
    if (!h) return;
    const prof = HERO_PROFILE[h.id] || { elem: '⚔️ 戰魂', col: '#f5d076', tags: ['均衡輸出', '連擊'] };
    const star = Math.min(cap, (d.heroes && d.heroes[h.id]) || 0), owned = star > 0, isMain = d.activeHero === h.id;
    const subId = typeof resolveSubHero === 'function' ? resolveSubHero() : (d.subHero || '');
    const isSub = subId === h.id;
    const rMeta = getRarity(h.r), skSet = getSkillSet(h.style);
    const visUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(h.id) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[h.id]) || '');
    const eqAtkEff = Math.round(h.eqAtk * (1 + (Math.max(1, star) - 1) * 0.28));
    const ownAtkEff = Math.round(h.ownAtk * (1 + (Math.max(1, star) - 1) * 0.35));

    const artEl = document.getElementById('p1HgArt');
    if (artEl) {
      artEl.src = visUrl;
      artEl.classList.toggle('locked', !owned);
      artEl.classList.toggle('fullbleed', /^data:image\/jpeg/i.test(visUrl) || /\.jpe?g(\?|$)/i.test(visUrl));
    }

    document.getElementById('p1HgTL').innerHTML = `
      <div class="p1-hg-rrow">
        <span class="p1-hg-rbadge" style="background:${rMeta.color}">${h.r}</span>
        <span class="p1-hg-elem" style="border-color:${prof.col}">${prof.elem}</span>
      </div>
      <div class="p1-hg-name">${esc(h.name)}</div>
      <div class="p1-hg-tags">
        <span class="p1-hg-tag">${prof.tags[0]}</span>
        <span class="p1-hg-tag">${prof.tags[1]}</span>
      </div>`;

    document.getElementById('p1HgTR').innerHTML = owned
      ? `<button class="p1-hg-pill" onclick="openInteractModal('${h.id}')">💖 互動／換裝</button>`
      : `<button class="p1-hg-pill" style="background:linear-gradient(135deg,#0284c7,#4338ca);" onclick="closeModals();openModal('gachaModal')">✨ 前往召喚</button>`;

    const skills = skSet.skills || [];
    const sIdx = Math.min(skills.length - 1, Math.max(0, P1.heroSkillIdx));
    const curSk = skills[sIdx];
    const skLv = (d.skillLv && d.skillLv[sIdx]) || 1;
    const skDesc = curSk
      ? (curSk.mult > 0
        ? `<b style="color:#f5d076;">${curSk.ico} ${curSk.name} (Lv.${skLv})</b>：發動 ${curSk.hits || 2} 段攻擊，總倍率 <b style="color:#38bdf8;">${Math.round(curSk.mult * (1 + (skLv - 1) * 0.10) * 100)}%</b>（冷卻 ${curSk.cd}s）`
        : `<b style="color:#f5d076;">${curSk.ico} ${curSk.name} (Lv.${skLv})</b>：開啟狂暴增幅，攻擊 <b style="color:#fb923c;">+${Math.round((0.65 + (skLv - 1) * 0.04) * 100)}%</b> 並大幅提升攻速（持續 ${(curSk.buffDur + (skLv - 1) * 0.15).toFixed(1)}s）`)
      : '';

    const rightActionBtn = isMain
      ? `<button class="up-btn purple" onclick="openInteractModal('${h.id}')">👗 互動換裝室</button>`
      : `<button class="up-btn ${isSub ? 'purple' : 'blue'}" ${isSub ? 'disabled' : ''} onclick="P1UI.setHeroRole('${h.id}','sub')">${isSub ? '💖 目前援護中' : '💖 設為援護副手'}</button>`;

    document.getElementById('p1HgInfo').innerHTML = `
      <div class="p1-hg-stats">
        <div class="p1-hg-stat"><span>出戰攻擊</span><b style="color:#fb923c">+${fmt(eqAtkEff)}%</b></div>
        <div class="p1-hg-stat"><span>持有全隊</span><b style="color:#34d399">+${fmt(ownAtkEff)}%</b></div>
        <div class="p1-hg-stat"><span>目前星級</span><b style="color:#f5d076">${owned ? '★' + fmtStar(star) : '未解鎖'}</b></div>
        <div class="p1-hg-stat"><span>羈絆等級</span><b style="color:#f472b6">L${Math.floor((typeof getHeroAffection === 'function' ? getHeroAffection(h.id) : 1) / 5) + 1}</b></div>
      </div>
      <div class="p1-hg-skills">
        ${skills.map((sk, idx) => `
          <div class="p1-hg-sk ${idx === sIdx ? 'on' : ''}" onclick="P1UI.selectHeroSkill(${idx})">
            <div>${sk.ico}</div><span>${sk.name}</span>
          </div>`).join('')}
      </div>
      <div class="p1-hg-skdesc">${skDesc}</div>
      <div class="p1-hg-actions">
        ${owned
          ? `<button class="up-btn ${isMain ? 'green' : ''}" ${isMain ? 'disabled' : ''} onclick="P1UI.setHeroRole('${h.id}','main')">${isMain ? '✅ 目前主戰中' : '⚡ 設為主戰出擊'}</button>${rightActionBtn}`
          : `<button class="p1-gold-cta" style="grid-column:span 2;padding:8px;font-size:12px;" onclick="closeModals();openModal('gachaModal')">✨ 前往女武神召喚聖殿解鎖</button>`}
      </div>`;

    document.getElementById('p1HgStrip').innerHTML = heroes.slice().reverse().map(it => {
      const hasIt = (d.heroes && d.heroes[it.id] > 0), rc = getRarity(it.r).color;
      const badge = d.activeHero === it.id ? '主' : (subId === it.id ? '援' : it.r);
      const thumb = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(it.id) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[it.id]) || '');
      return `<div class="p1-hg-av ${it.id === h.id ? 'active' : ''} ${hasIt ? '' : 'locked'}" style="border-color:${it.id === h.id ? '#fef08a' : rc};" onclick="P1UI.selectHeroView('${it.id}')">
        <img src="${thumb}" alt=""><div class="p1-hg-av-tag">${badge}</div>
      </div>`;
    }).join('');
  }

  function renderWheelBody() {
    const body = document.getElementById('p1WheelBody');
    if (!body) return;
    const m = getMeta();
    const cEl = document.getElementById('p1WheelCoins');
    if (cEl) cEl.textContent = `🪙 ${m.wheelCoins || 0}`;
    document.getElementById('p1WTabSpin').classList.toggle('active', P1.wheelTab === 'spin');
    document.getElementById('p1WTabTask').classList.toggle('active', P1.wheelTab === 'task');

    if (P1.wheelTab === 'task') {
      body.innerHTML = WHEEL_TASKS.map(t => {
        const prog = getWheelTaskProg(t), done = prog >= t.target, claimed = !!m.wheelTasks[t.id];
        return `<div class="up-row" style="border-color:${done && !claimed ? '#f5d076' : 'rgba(148,163,184,0.22)'};">
          <div>
            <div style="font-size:12.5px;font-weight:800;">${t.name}</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:2px;">進度：${Math.min(prog, t.target)} / ${t.target}｜獎勵：<b style="color:#fef08a;">🪙×${t.coins}</b></div>
          </div>
          <button class="up-btn ${done && !claimed ? 'green' : ''}" ${!done || claimed ? 'disabled' : ''} onclick="P1UI.claimWheelTask('${t.id}')">${claimed ? '✅已領' : (done ? '領取' : '未達成')}</button>
        </div>`;
      }).join('');
      return;
    }

    const n = WHEEL_PRIZES.length;
    const pPrev = WHEEL_PRIZES[(P1.wheelIdx - 1 + n) % n];
    const pCur = WHEEL_PRIZES[P1.wheelIdx % n];
    const pNext = WHEEL_PRIZES[(P1.wheelIdx + 1) % n];

    body.innerHTML = `
      <div class="p1-slot-stage">
        <div class="p1-slot-card"><div class="si" id="p1SlPrevI">${pPrev.ico}</div><div class="sn" id="p1SlPrevN">${pPrev.name}</div></div>
        <div class="p1-slot-card center">
          <div style="font-size:9px;font-weight:900;color:#fde68a;" id="p1SlCurR">${pCur.r} 精選</div>
          <div class="si" id="p1SlCurI">${pCur.ico}</div>
          <div class="sn" id="p1SlCurN">${pCur.name}</div>
        </div>
        <div class="p1-slot-card"><div class="si" id="p1SlNextI">${pNext.ico}</div><div class="sn" id="p1SlNextN">${pNext.name}</div></div>
      </div>
      <div style="font-size:10.5px;font-weight:800;color:#bae6fd;margin-bottom:5px;text-align:center;">可獲得商品（100% 必中）</div>
      <div class="p1-pool-grid">
        ${WHEEL_PRIZES.map(p => `<div class="p1-pool-it" style="border-color:${getRarity(p.r).color}77;"><div style="font-size:17px;">${p.ico}</div><div>${p.name}</div></div>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px;font-size:11px;color:#cbd5e1;">
        <span>✨ 每次消耗 🪙1 神域幣</span>
        <label style="display:flex;align-items:center;gap:4px;cursor:pointer;">
          <input type="checkbox" ${P1.wheelSkip ? 'checked' : ''} style="accent-color:#f5d076;" onchange="P1UI.setWheelSkip(this.checked)" />
          <span>跳過動畫</span>
        </label>
      </div>
      <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:7px;">
        <button class="p1-gold-cta" id="p1SpinBtn" ${P1.wheelSpinning || (m.wheelCoins || 0) <= 0 ? 'disabled' : ''} onclick="P1UI.spinWheel()">🎰 抽獎（🪙 1）</button>
        <button class="up-btn blue" style="border-radius:99px;font-size:11.5px;" onclick="P1UI.switchWheelTab('task')">📋 任務領幣</button>
      </div>`;
  }

  function updateSlotDisplay(idx) {
    const n = WHEEL_PRIZES.length;
    const pPrev = WHEEL_PRIZES[(idx - 1 + n) % n], pCur = WHEEL_PRIZES[idx % n], pNext = WHEEL_PRIZES[(idx + 1) % n];
    const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    s('p1SlPrevI', pPrev.ico); s('p1SlPrevN', pPrev.name);
    s('p1SlCurR', `${pCur.r} 精選`); s('p1SlCurI', pCur.ico); s('p1SlCurN', pCur.name);
    s('p1SlNextI', pNext.ico); s('p1SlNextN', pNext.name);
  }

  function renderHubModal() {
    const rem = fmtCountdown(Math.max(0, P1.eventEndTs - Date.now()));
    const box = document.getElementById('p1HubGrid');
    if (!box) return;
    box.innerHTML = `
      <div class="p1-hub-card wide" style="background:linear-gradient(120deg,#0f766e,#1d4ed8 58%,#4c1d95);" onclick="P1UI.openWheel()">
        <span class="p1-hub-bg-ico">🎰</span>
        <div class="p1-hub-t">✨ 神域饋贈・秘寶輪盤</div>
        <div class="p1-hub-s">完成推關與開箱任務免費拿幣，最高直抽 💎1,200 鑽！</div>
        <div class="p1-hub-cd">活動剩餘 ${rem}</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#92400e,#7c2d12);" onclick="P1UI.openShop('fund')">
        <span class="p1-hub-bg-ico">📈</span>
        <div class="p1-hub-t">5500% 成長基金</div>
        <div class="p1-hub-s">等級達標免費＋尊榮領</div>
        <div class="p1-hub-cd">永久返利</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#9f1239,#581c87);" onclick="P1UI.openShop('cum')">
        <span class="p1-hub-bg-ico">🔥</span>
        <div class="p1-hub-t">限時累計儲值</div>
        <div class="p1-hub-s">達標直領 UR 龍女帝</div>
        <div class="p1-hub-cd">VIP 同步累計</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#6b21a8,#312e81);" onclick="closeModals();openModal('achModal')">
        <span class="p1-hub-bg-ico">🏅</span>
        <div class="p1-hub-t">成就榮耀稱號</div>
        <div class="p1-hub-s">領鑽＋全隊永久攻加成</div>
        <div class="p1-hub-cd">常駐養成</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#065f46,#0f172a);" onclick="closeModals();openModal('talentModal')">
        <span class="p1-hub-bg-ico">💠</span>
        <div class="p1-hub-t">覺醒天賦強化</div>
        <div class="p1-hub-s">暴傷／極速冷卻／幸運</div>
        <div class="p1-hub-cd">戰力躍升</div>
      </div>`;
  }

  function renderShopBody() {
    const body = document.getElementById('p1ShopBody');
    if (!body || !window.G || !G.data) return;
    const d = G.data, m = getMeta(), exp = Number(d.vipExp) || 0;
    const lv = typeof getVipLevel === 'function' ? getVipLevel(exp) : 0;
    const tiers = typeof VIP_TIERS !== 'undefined' ? VIP_TIERS : [{ lv: 0, need: 0, desc: '' }];
    const curT = tiers[lv] || tiers[0], nextT = tiers[lv + 1];
    const pct = nextT ? Math.min(100, Math.round(((exp - curT.need) / (nextT.need - curT.need)) * 100)) : 100;

    const map = { recharge: 'p1ShTabRech', fund: 'p1ShTabFund', cum: 'p1ShTabCum', free: 'p1ShTabFree', code: 'p1ShTabCode' };
    Object.keys(map).forEach(k => { const b = document.getElementById(map[k]); if (b) b.classList.toggle('active', P1.shopTab === k); });

    const vipCard = `
      <div class="vip-card" style="margin-bottom:9px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:14px;font-weight:900;color:#f5d076;">👑 尊榮 VIP ${lv}</span>
          <span style="font-size:10.5px;color:#cbd5e1;">累儲 NT$${exp.toLocaleString()} ${nextT ? `/ 下級 NT$${nextT.need}` : '(滿級)'}</span>
        </div>
        <div class="vip-track"><div class="vip-fill" style="width:${pct}%"></div></div>
        <div style="font-size:10px;color:#fef3c7;">${curT.desc || ''}</div>
      </div>`;

    if (P1.shopTab === 'recharge') {
      const packs = (G.config && G.config.shopPacks) || (typeof DEFAULT_CONFIG !== 'undefined' ? DEFAULT_CONFIG.shopPacks : []);
      const fb = d.firstBuy || {}, methods = (G.config && G.config.payMethods) || ['LINE Pay', '銀行轉帳'];
      body.innerHTML = vipCard + `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
          <span style="font-size:11px;font-weight:800;color:#f5d076;">🔥 鑽石禮包（點擊複製訂單）</span>
          <select class="f-input" id="p1PaySel" style="width:auto;padding:3px 7px;font-size:10.5px;">${methods.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select>
        </div>
        <div class="p1-pack-grid">
          ${packs.map((pk, idx) => `
            <div class="p1-pack-tile" style="border-color:${pk.color || '#f5d076'};" onclick="P1UI.copyPack(${idx})">
              ${!fb[pk.price] ? '<span class="p1-pack-ribbon">首儲鑽×2</span>' : ''}
              <div style="font-size:26px;margin-top:6px;">💎</div>
              <div style="font-size:11.5px;font-weight:900;color:${pk.color || '#fef3c7'};">${esc(pk.title)}</div>
              <div style="font-size:10px;color:#cbd5e1;line-height:1.4;">💎${fmt(pk.dia)} ＋ 🔮${fmt(pk.chests)}箱${pk.stones ? `<br>💠${pk.stones}石` : ''}${pk.hero ? ` ＋ 👑${getHeroInfo(pk.hero).name}` : ''}</div>
              <button class="up-btn ${pk.btn || ''}" style="width:100%;padding:6px;min-width:0;">NT$ ${pk.price}</button>
            </div>`).join('')}
        </div>`;
      return;
    }

    if (P1.shopTab === 'fund') {
      const myLv = Number(d.lv) || 1, vipOn = lv >= 1;
      body.innerHTML = `
        <div class="vip-card" style="border-color:#f5d076;margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="color:#fef08a;font-size:13.5px;">📈 成長基金・5500% 返利</b>
            <span style="font-size:10px;color:${vipOn ? '#6ee7b7' : '#fda4af'};font-weight:800;">${vipOn ? '✅ 尊榮線已解鎖' : '🔒 任一首儲(VIP1)解鎖右欄'}</span>
          </div>
          <div style="font-size:10px;color:#cbd5e1;margin-top:3px;">目前等級：<b>Lv.${fmt(myLv)}</b>｜左欄全體免費領，右欄 VIP1 起全數加碼領取！</div>
        </div>
        ${GROWTH_FUND_TIERS.map(t => {
          const reach = myLv >= t.lv, fDone = !!m.fundFree[t.lv], vDone = !!m.fundVip[t.lv];
          return `<div class="p1-fund-row">
            <div style="font-size:11.5px;font-weight:900;color:${reach ? '#f5d076' : '#94a3b8'};">Lv.${t.lv}</div>
            <button class="p1-fund-btn ${fDone ? 'done' : (reach ? 'ready' : '')}" ${fDone || !reach ? 'disabled' : ''} onclick="P1UI.claimFund(${t.lv}, false)">
              ${fDone ? '✓ 免費已領' : `免費 💎${t.freeDia}`}
            </button>
            <button class="p1-fund-btn ${vDone ? 'done' : (reach && vipOn ? 'vip-ready' : '')}" ${vDone || !reach ? 'disabled' : ''} onclick="P1UI.claimFund(${t.lv}, true)">
              ${vDone ? '✓ 尊榮已領' : (vipOn ? `💎${t.vipDia}+🔮${t.vipChests}` : `🔒 💎${t.vipDia}`)}
            </button>
          </div>`;
        }).join('')}`;
      return;
    }

    if (P1.shopTab === 'cum') {
      body.innerHTML = vipCard + `
        <div style="font-size:11px;font-weight:800;color:#fda4af;margin-bottom:7px;">🔥 累計儲值達標直領大獎（同步真實 VIP 累儲）</div>` +
        CUM_TOPUP_TIERS.map(t => {
          const ok = exp >= t.need, done = !!m.cumTopup[t.need];
          const heroTxt = t.heroId ? `👑${getHeroInfo(t.heroId).name}＋` : '';
          return `<div class="up-row" style="border-color:${ok && !done ? '#f5d076' : 'rgba(148,163,184,0.22)'};">
            <div style="max-width:69%;">
              <div style="font-size:12.5px;font-weight:900;color:#fef3c7;">${t.title} <span style="font-size:10px;color:#94a3b8;">(${Math.min(exp, t.need)}/${t.need})</span></div>
              <div style="font-size:10px;color:#7dd3fc;margin-top:2px;">${heroTxt}💎${fmt(t.dia)}＋🔮${t.chests}箱＋💠${t.stones}石</div>
            </div>
            <button class="up-btn ${ok && !done ? 'green' : ''}" ${!ok || done ? 'disabled' : ''} onclick="P1UI.claimCumTopup(${t.need})">${done ? '✅已領' : (ok ? '領取' : '未達標')}</button>
          </div>`;
        }).join('');
      return;
    }

    if (P1.shopTab === 'free') {
      const dOk = m.supplyDaily !== getTodayStr(), wOk = m.supplyWeekly !== getWeekKey(), mOk = m.supplyMonthly !== getMonthKey();
      const skins = getSkins();
      body.innerHTML = `
        <div style="font-size:11px;font-weight:900;color:#6ee7b7;margin-bottom:6px;">🎁 日／週／月 0 元免費補給禮包</div>
        <div class="p1-free-grid">
          <div class="p1-free-card ${dOk ? '' : 'done'}">
            <div style="font-size:10.5px;font-weight:900;color:#a7f3d0;">日常免費</div>
            <div style="font-size:20px;">🎁</div>
            <div style="font-size:9px;color:#cbd5e1;">💎120<br>🔮15箱</div>
            <button class="up-btn green" style="min-width:0;padding:4px;font-size:10px;" ${dOk ? '' : 'disabled'} onclick="P1UI.claimSupply('daily')">${dOk ? '免費領' : '已領'}</button>
          </div>
          <div class="p1-free-card ${wOk ? '' : 'done'}">
            <div style="font-size:10.5px;font-weight:900;color:#7dd3fc;">每週免費</div>
            <div style="font-size:20px;">📦</div>
            <div style="font-size:9px;color:#cbd5e1;">💎400<br>🔮50 💠5</div>
            <button class="up-btn blue" style="min-width:0;padding:4px;font-size:10px;" ${wOk ? '' : 'disabled'} onclick="P1UI.claimSupply('weekly')">${wOk ? '免費領' : '已領'}</button>
          </div>
          <div class="p1-free-card ${mOk ? '' : 'done'}">
            <div style="font-size:10.5px;font-weight:900;color:#fde68a;">月度免費</div>
            <div style="font-size:20px;">👑</div>
            <div style="font-size:9px;color:#cbd5e1;">💎1200<br>🔮150 🪙2</div>
            <button class="up-btn" style="min-width:0;padding:4px;font-size:10px;" ${mOk ? '' : 'disabled'} onclick="P1UI.claimSupply('monthly')">${mOk ? '免費領' : '已領'}</button>
          </div>
        </div>
        <div style="font-size:11.5px;font-weight:900;color:#f9a8d4;margin:8px 0 6px;">👗 緋紅龍女帝・限定換裝時裝</div>
        ${skins.map(sk => {
          const owned = typeof hasSkin === 'function' && hasSkin(sk.id);
          const eq = typeof getEquippedSkinId === 'function' && getEquippedSkinId(sk.heroId) === sk.id;
          const thumb = (typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(sk.heroId, sk.id) : '') || (window.HERO_IMG_MAP && HERO_IMG_MAP[sk.heroId]) || '';
          return `<div class="up-row" style="border-color:${sk.color};background:linear-gradient(135deg,rgba(88,28,135,0.38),rgba(14,20,36,0.94));">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
              <div class="rank-av" style="width:46px;height:46px;border-color:${sk.color};"><img class="art-thumb" src="${thumb}" alt=""></div>
              <div style="min-width:0;">
                <div style="font-size:12.5px;font-weight:800;color:${sk.color};">${sk.ico} ${esc(sk.name)} <span class="skin-tag-pill">攻+${sk.atkPct}%</span></div>
                <div style="font-size:10px;color:#cbd5e1;margin-top:2px;">加贈 💎${fmt(sk.dia)} ＋ 🔮${sk.chests}箱 ＋ 💠${sk.stones}石</div>
              </div>
            </div>
            ${owned
              ? `<button class="up-btn ${eq ? 'green' : 'purple'}" style="min-width:68px;" onclick="openInteractModal('${sk.heroId}')">${eq ? '✅穿戴中' : '👗換裝'}</button>`
              : `<button class="up-btn ${sk.btn}" style="min-width:68px;" onclick="copySkinOrder('${sk.id}')">NT$ ${sk.price}</button>`}
          </div>`;
        }).join('')}`;
      return;
    }

    const note = (G.config && G.config.payNote) || '付款後請將訂單與截圖傳至 LINE 聊天室，管理員將立即發放專屬兌換序號或直充入帳！';
    body.innerHTML = vipCard + `
      <div class="gm-card" style="border-color:rgba(56,189,248,0.5);">
        <span class="gm-label" style="color:#7dd3fc;">🔑 輸入儲值序號 / 時裝禮包碼</span>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <input class="f-input" id="p1RedeemInput" placeholder="輸入序號代碼..." style="text-transform:uppercase;" />
          <button class="up-btn blue" id="p1BtnRedeem" onclick="P1UI.redeemCode()">立即兌換</button>
        </div>
      </div>
      <div class="pay-note-box">${esc(note)}</div>`;
  }

  /* ==================== 6. 對外 API ==================== */
  window.P1UI = {
    closeReward() {
      const ov = document.getElementById('p1RewardOverlay');
      if (ov) ov.classList.remove('open');
    },
    toggleLobbyAnim() {
      if (!P1.hasLobbyVideo) return;
      if (typeof initAudio === 'function') initAudio();
      P1.animMode = P1.animMode === 'video' ? 'art' : 'video';
      try { localStorage.setItem('valk_lobby_anim_v31', P1.animMode); } catch {}
      applyLobbyAnimVisualState();
      if (typeof showToast === 'function') showToast(P1.animMode === 'video' ? '🎬 已切換大廳動態演出' : '🖼️ 已切換高清 2.5D 立繪');
    },
    cycleLobbyBg() {
      if (!P1.bgPool || P1.bgPool.length < 2) return;
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('flip');
      P1.bgPoolIdx = (P1.bgPoolIdx + 1) % P1.bgPool.length;
      P1.bgKey = '';
      syncLobbyHUD();
    },
    enterBattle() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('equip');
      P1.inLobby = false;
      pauseLobbyMedia();
      const el = document.getElementById('p1Lobby'); if (el) el.classList.add('hidden');
    },
    enterLobby() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('flip');
      P1.inLobby = true;
      const el = document.getElementById('p1Lobby'); if (el) el.classList.remove('hidden');
      syncLobbyHUD();
      resumeLobbyMedia();
    },
    clickMiniBanner() {
      const b = MINI_BANNERS[P1.bannerIdx % MINI_BANNERS.length];
      if (b && typeof b.act === 'function') b.act();
    },

    openAfk() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      renderAfkModal();
      const m = document.getElementById('p1AfkModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    claimAfk() {
      const afk = calcAfkLoot();
      if (!afk.ready || !window.G || !G.data) return;
      const meta = getMeta();
      meta.afkLastClaimMs = Date.now();
      G.data.gold += afk.gold; G.data.diamonds += afk.dia;
      G.data.chests += afk.chests; G.data.awakeningStones = (G.data.awakeningStones || 0) + afk.stones;
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('lvup');
      if (typeof closeModals === 'function') closeModals();
      showRewardPopup('✦ 掛機秘寶領取成功 ✦', [
        { ico: '💰', val: '+' + fmt(afk.gold), name: '金幣' },
        { ico: '💎', val: '+' + fmt(afk.dia), name: '鑽石' },
        { ico: '🔮', val: '+' + fmt(afk.chests), name: '裝備箱' },
        afk.stones > 0 ? { ico: '💠', val: '+' + afk.stones, name: '覺醒石' } : null
      ]);
      syncLobbyHUD();
    },

    openOnline() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      renderOnlineModal();
      const m = document.getElementById('p1OnlineModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    claimOnline(sec) {
      const r = ONLINE_REWARDS.find(x => x.sec === sec), m = getMeta();
      if (!r || !window.G || !G.data || m.onlineSec < sec || m.onlineClaimed[sec]) return;
      m.onlineClaimed[sec] = true;
      G.data.diamonds += r.dia; G.data.chests += r.chests;
      G.data.awakeningStones = (G.data.awakeningStones || 0) + r.stones;
      if (r.coins) m.wheelCoins = (m.wheelCoins || 0) + r.coins;
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('lvup');
      renderOnlineModal(); syncLobbyHUD();
      showRewardPopup(`✦ 在線 ${r.lbl} 獎勵 ✦`, [
        { ico: '💎', val: '+' + r.dia, name: '鑽石' },
        r.chests ? { ico: '🔮', val: '+' + r.chests, name: '裝備箱' } : null,
        r.stones ? { ico: '💠', val: '+' + r.stones, name: '覺醒石' } : null,
        r.coins ? { ico: '🪙', val: '+' + r.coins, name: '神域幣' } : null
      ]);
    },

    openSign(tab = 'sign') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      P1.signTab = tab; renderSignBody();
      const m = document.getElementById('p1SignModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchSignTab(tab) { P1.signTab = tab; renderSignBody(); },
    claimSign() {
      if (!window.G || !G.data || G.data.dailySigned) return;
      const r = (window.DAILY_REWARDS || [])[(G.data.loginStreak || 0) % 7];
      if (typeof claimDailySign === 'function') claimDailySign();
      renderSignBody(); syncLobbyHUD();
      if (r) showRewardPopup(`✦ 第 ${r.day} 日簽到豪禮 ✦`, [
        { ico: '💎', val: '+' + r.dia, name: '鑽石' },
        { ico: '🔮', val: '+' + r.chests, name: '裝備箱' },
        { ico: '💠', val: '+' + r.stones, name: '覺醒石' }
      ]);
    },
    claimSignMilestone(days) {
      const ms = SIGN_MILESTONES.find(x => x.days === days), m = getMeta();
      const streak = (window.G && G.data && Number(G.data.loginStreak)) || 0;
      if (!ms || streak < days || m.signMilestones[days]) return;
      m.signMilestones[days] = true;
      G.data.diamonds += ms.dia; G.data.chests += ms.chests;
      G.data.awakeningStones = (G.data.awakeningStones || 0) + ms.stones;
      m.wheelCoins = (m.wheelCoins || 0) + ms.coins;
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('legend');
      renderSignBody(); syncLobbyHUD();
      showRewardPopup(`✦ 累計簽到 ${days} 天大箱 ✦`, [
        { ico: '💎', val: '+' + ms.dia, name: '鑽石' },
        { ico: '🔮', val: '+' + ms.chests, name: '裝備箱' },
        { ico: '💠', val: '+' + ms.stones, name: '覺醒石' },
        { ico: '🪙', val: '+' + ms.coins, name: '神域幣' }
      ]);
    },
    claimActChest(pts) {
      if (typeof claimDailyActChest === 'function') claimDailyActChest(pts);
      renderSignBody(); syncLobbyHUD();
    },

    openHeroGallery(hid) {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      P1.heroTab = 'gallery'; P1.heroSkillIdx = 0;
      P1.heroViewId = hid || (window.G && G.data && G.data.activeHero) || 'H10';
      renderHeroGallery();
      const m = document.getElementById('p1HeroModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchHeroTab(tab) { P1.heroTab = tab; renderHeroGallery(); },
    selectHeroView(hid) { P1.heroViewId = hid; P1.heroSkillIdx = 0; if (typeof playSfx === 'function') playSfx('flip'); renderHeroGallery(); },
    selectHeroSkill(idx) { P1.heroSkillIdx = idx; if (typeof playSfx === 'function') playSfx('flip'); renderHeroGallery(); },
    setHeroRole(hid, role) {
      if (role === 'main' && typeof switchHero === 'function') switchHero(hid);
      if (role === 'sub' && typeof setSubHero === 'function') setSubHero(hid);
      renderHeroGallery(); syncLobbyHUD();
    },
    claimCodex(cnt) { if (typeof claimCodex === 'function') claimCodex(cnt); renderHeroGallery(); syncLobbyHUD(); },

    openWheel(tab = 'spin') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      P1.wheelTab = tab; renderWheelBody();
      const m = document.getElementById('p1WheelModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    closeWheel() { if (!P1.wheelSpinning && typeof closeModals === 'function') closeModals(); },
    switchWheelTab(tab) { if (!P1.wheelSpinning) { P1.wheelTab = tab; renderWheelBody(); } },
    setWheelSkip(v) { P1.wheelSkip = !!v; },
    claimWheelTask(taskId) {
      const t = WHEEL_TASKS.find(x => x.id === taskId), m = getMeta();
      if (!t || m.wheelTasks[taskId] || getWheelTaskProg(t) < t.target) return;
      m.wheelTasks[taskId] = true; m.wheelCoins = (m.wheelCoins || 0) + t.coins;
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('equip');
      renderWheelBody(); syncLobbyHUD();
      showRewardPopup('✦ 獲得神域代幣 ✦', [{ ico: '🪙', val: '×' + t.coins, name: '神域幣' }]);
    },
    spinWheel() {
      const m = getMeta();
      if (P1.wheelSpinning || !window.G || !G.data) return;
      if ((m.wheelCoins || 0) <= 0) { if (typeof showToast === 'function') showToast('🪙 神域幣不足，請到任務頁免費領取！'); return; }
      if (typeof initAudio === 'function') initAudio();
      m.wheelCoins -= 1; saveMeta(false);

      const totW = WHEEL_PRIZES.reduce((s, p) => s + p.w, 0);
      let roll = Math.random() * totW, winIdx = 0;
      for (let i = 0; i < WHEEL_PRIZES.length; i++) { roll -= WHEEL_PRIZES[i].w; if (roll <= 0) { winIdx = i; break; } }

      const award = () => {
        P1.wheelSpinning = false; P1.wheelIdx = winIdx;
        const p = WHEEL_PRIZES[winIdx];
        if (p.type === 'dia') G.data.diamonds += p.val;
        else if (p.type === 'chests') G.data.chests += p.val;
        else if (p.type === 'stones') G.data.awakeningStones = (G.data.awakeningStones || 0) + p.val;
        else if (p.type === 'gold') G.data.gold += p.val;
        saveMeta(true);
        if (typeof playSfx === 'function') playSfx(p.r === 'UR' || p.r === 'SSR' ? 'legend' : 'lvup');
        renderWheelBody(); syncLobbyHUD();
        showRewardPopup('✦ 神域饋贈・恭喜獲得 ✦', [{ ico: p.ico, val: p.name, name: p.r + ' 獎勵' }]);
      };

      if (P1.wheelSkip) { updateSlotDisplay(winIdx); award(); return; }

      P1.wheelSpinning = true;
      const btn = document.getElementById('p1SpinBtn'); if (btn) btn.disabled = true;
      const n = WHEEL_PRIZES.length, totalSteps = 22 + ((winIdx - P1.wheelIdx + n) % n);
      let step = 0;
      const tick = () => {
        P1.wheelIdx = (P1.wheelIdx + 1) % n;
        updateSlotDisplay(P1.wheelIdx);
        if (typeof playSfx === 'function') playSfx('flip', 0.88 + (step / totalSteps) * 0.4);
        step++;
        if (step >= totalSteps) { setTimeout(award, 260); return; }
        const remain = totalSteps - step;
        setTimeout(tick, remain > 10 ? 55 : (remain > 4 ? 120 : 220));
      };
      tick();
    },

    openLaunch() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      renderHubModal();
      const m = document.getElementById('p1LaunchModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },

    openShop(tab = 'recharge') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      pauseLobbyMedia();
      P1.shopTab = tab; renderShopBody();
      const m = document.getElementById('p1ShopModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchShopTab(tab) { P1.shopTab = tab; renderShopBody(); },
    copyPack(idx) {
      const sel = document.getElementById('p1PaySel'), origSel = document.getElementById('payMethodSel');
      if (sel && origSel) origSel.value = sel.value;
      if (typeof copyShopOrder === 'function') copyShopOrder(idx);
    },
    claimFund(lv, isVip) {
      if (!window.G || !G.data) return;
      const t = GROWTH_FUND_TIERS.find(x => x.lv === lv), m = getMeta();
      if (!t || (Number(G.data.lv) || 1) < lv) return;
      const vipOn = (typeof getVipLevel === 'function' ? getVipLevel(G.data.vipExp) : 0) >= 1;
      if (isVip && !vipOn) {
        if (typeof showToast === 'function') showToast('🔒 完成任一首儲（VIP1）即可解鎖全套成長基金尊榮大獎！');
        this.switchShopTab('recharge'); return;
      }
      if (isVip ? m.fundVip[lv] : m.fundFree[lv]) return;
      const items = [];
      if (isVip) {
        m.fundVip[lv] = true; G.data.diamonds += t.vipDia; G.data.chests += t.vipChests;
        items.push({ ico: '💎', val: '+' + t.vipDia, name: '尊榮鑽石' }, { ico: '🔮', val: '+' + t.vipChests, name: '裝備箱' });
      } else {
        m.fundFree[lv] = true; G.data.diamonds += t.freeDia;
        items.push({ ico: '💎', val: '+' + t.freeDia, name: '免費鑽石' });
      }
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('lvup');
      renderShopBody(); syncLobbyHUD();
      showRewardPopup(`✦ Lv.${lv} 成長基金 ✦`, items);
    },
    claimCumTopup(need) {
      const t = CUM_TOPUP_TIERS.find(x => x.need === need), m = getMeta();
      if (!t || !window.G || !G.data || (Number(G.data.vipExp) || 0) < need || m.cumTopup[need]) return;
      m.cumTopup[need] = true;
      G.data.diamonds += t.dia; G.data.chests += t.chests;
      G.data.awakeningStones = (G.data.awakeningStones || 0) + t.stones;
      const items = [
        { ico: '💎', val: '+' + fmt(t.dia), name: '鑽石' },
        { ico: '🔮', val: '+' + t.chests, name: '裝備箱' },
        { ico: '💠', val: '+' + t.stones, name: '覺醒石' }
      ];
      if (t.heroId) {
        const cap = (G.config && G.config.maxHeroStar) || 999;
        G.data.heroes[t.heroId] = Math.min(cap, (G.data.heroes[t.heroId] || 0) + 1);
        items.unshift({ ico: '👑', val: getHeroInfo(t.heroId).name, name: '女武神' });
      }
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('legend');
      renderShopBody(); syncLobbyHUD();
      showRewardPopup(`✦ ${t.title} ✦`, items);
    },
    claimSupply(kind) {
      if (!window.G || !G.data) return;
      const m = getMeta();
      let items = [], title = '';
      if (kind === 'daily') {
        if (m.supplyDaily === getTodayStr()) return;
        m.supplyDaily = getTodayStr(); G.data.diamonds += 120; G.data.chests += 15;
        title = '✦ 日常免費補給 ✦';
        items = [{ ico: '💎', val: '+120', name: '鑽石' }, { ico: '🔮', val: '+15', name: '裝備箱' }];
      } else if (kind === 'weekly') {
        if (m.supplyWeekly === getWeekKey()) return;
        m.supplyWeekly = getWeekKey(); G.data.diamonds += 400; G.data.chests += 50; G.data.awakeningStones = (G.data.awakeningStones || 0) + 5;
        title = '✦ 每週免費補給 ✦';
        items = [{ ico: '💎', val: '+400', name: '鑽石' }, { ico: '🔮', val: '+50', name: '裝備箱' }, { ico: '💠', val: '+5', name: '覺醒石' }];
      } else if (kind === 'monthly') {
        if (m.supplyMonthly === getMonthKey()) return;
        m.supplyMonthly = getMonthKey(); G.data.diamonds += 1200; G.data.chests += 150; m.wheelCoins = (m.wheelCoins || 0) + 2;
        title = '✦ 月度免費補給 ✦';
        items = [{ ico: '💎', val: '+1200', name: '鑽石' }, { ico: '🔮', val: '+150', name: '裝備箱' }, { ico: '🪙', val: '+2', name: '神域幣' }];
      } else return;
      saveMeta(true);
      if (typeof playSfx === 'function') playSfx('lvup');
      renderShopBody(); syncLobbyHUD();
      showRewardPopup(title, items);
    },
    async redeemCode() {
      const inp = document.getElementById('p1RedeemInput'), btn = document.getElementById('p1BtnRedeem');
      const code = inp ? inp.value.trim() : '';
      if (!code) { if (typeof showToast === 'function') showToast('⚠️ 請輸入序號'); return; }
      if (btn) { btn.disabled = true; btn.textContent = '驗證中...'; }
      const res = typeof callApi === 'function' ? await callApi('redeemCode', { code }) : null;
      if (btn) { btn.disabled = false; btn.textContent = '立即兌換'; }
      if (!res || !res.ok) { if (typeof showToast === 'function') showToast(res ? res.error : '❌ 兌換失敗'); return; }
      if (inp) inp.value = '';
      if (res.state) {
        G.data = res.state;
        if (typeof ensureSkinStruct === 'function') ensureSkinStruct(G.data);
        if (typeof calcDerived === 'function') G.heroHp = calcDerived().maxHp;
        G.gearDirty = true; G.lastHeroKeyUi = '';
      }
      if (typeof playSfx === 'function') playSfx('legend');
      if (typeof showToast === 'function') showToast(res.msg);
      if (typeof renderAllUI === 'function') renderAllUI(true);
      renderShopBody(); syncLobbyHUD();
    }
  };

  /* ==================== 7. 啟動、背景生命週期與自動輪播 ==================== */
  function bootWhenReady() {
    P1.eventEndTs = getEventEndTs();
    injectStyles();
    injectDOM();
    renderMiniBanner();
    hookLegacyModals();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') pauseLobbyMedia();
      else resumeLobbyMedia();
    });
    // iOS/LINE 首次點擊解鎖自動播放
    document.addEventListener('pointerdown', () => resumeLobbyMedia(), { once: true });

    const waitTimer = setInterval(() => {
      if (window.G && G.ready && G.data) {
        clearInterval(waitTimer);
        if (P1.initDone) return;
        P1.initDone = true;
        hookLegacyModals();
        getMeta();
        syncLobbyHUD();

        P1.syncTimer = setInterval(() => {
          if (document.visibilityState === 'visible' && window.G && G.ready && G.data) {
            const m = getMeta();
            m.onlineSec = (Number(m.onlineSec) || 0) + 1;
            if (m.onlineSec % 10 === 0) saveMeta(false);
          }
          syncLobbyHUD();
        }, 1000);

        P1.bannerTimer = setInterval(() => {
          P1.bannerIdx = (P1.bannerIdx + 1) % MINI_BANNERS.length;
          renderMiniBanner();
        }, 4200);

        // 若 bg/ 放了多張大廳圖，每 18 秒自動淡入淡出輪播
        P1.bgRotateTimer = setInterval(() => {
          if (isLobbyVisibleAndActive() && P1.bgPool && P1.bgPool.length > 1) {
            P1.bgPoolIdx = (P1.bgPoolIdx + 1) % P1.bgPool.length;
            P1.bgKey = '';
            syncLobbyHUD();
          }
        }, 18000);
      }
    }, 150);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootWhenReady);
  else bootWhenReady();
})();
