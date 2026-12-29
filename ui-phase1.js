/* ============================================================================
 * ⚔️ 緋紅女武神 RPG — V3.0 商業二遊旗艦完全改版 (ui-phase1.js)
 * 整合參考影片全部核心留存機制 × 100% 對齊真實後端與雲端同步：
 * 1. 極簡大廳＋管理員專屬 👑GM＋即時累積掛機寶箱(AFK Chest)＋在線獎勵
 * 2. 全站通用「✦ 恭喜獲得 ✦」金光頒獎彈窗
 * 3. 全屏女武神殿堂（元素徽章＋定位標籤＋6維屬性＋展開式技能詳情＋圖鑑）
 * 4. 神域饋贈（橫向3視窗滾動輪盤＋神域任務領幣＋跳過動畫）
 * 5. 七日拱門簽到＋5/10/15/20天累簽里程碑＋每日活躍整合
 * 6. 開服慶典 6 宮格海報總覽牆
 * 7. 儲值與補給 5 分頁（鑽石首儲×2／5500%成長基金／限時累儲領UR／日週月免費補給＋時裝／序號）
 * ============================================================================ */
(function () {
  if (window.__P1_LOBBY_LOADED__) return;
  window.__P1_LOBBY_LOADED__ = true;

  const P1 = {
    inLobby: true,
    lobbyBgUrl: '',
    eventEndTs: 0,
    syncTimer: null,
    bannerTimer: null,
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
    initDone: false
  };

  /* ---------- 10 位女武神元素與定位資料（對齊影片角色頁資訊層級） ---------- */
  const HERO_PROFILE = {
    H1:  { elem: '⚜️ 聖風', col: '#34d399', tags: ['均衡斬擊', '新手成長'] },
    H2:  { elem: '🔥 烈焰', col: '#fb923c', tags: ['群體灼燒', '火浪推進'] },
    H3:  { elem: '❄️ 冰霜', col: '#38bdf8', tags: ['劍氣穿刺', '穩定輸出'] },
    H4:  { elem: '⚡ 雷霆', col: '#818cf8', tags: ['高速影斬', '連鎖雷擊'] },
    H5:  { elem: '⚡ 紫電', col: '#c084fc', tags: ['高頻暴擊', '夜影收割'] },
    H6:  { elem: '⚜️ 聖光', col: '#fde047', tags: ['星辰劍雨', '全隊增幅'] },
    H7:  { elem: '🔥 煉獄', col: '#f97316', tags: ['熔柱爆發', '滅世隕石'] },
    H8:  { elem: '⚡ 雷神', col: '#60a5fa', tags: ['九天雷劫', '雷神覺醒'] },
    H9:  { elem: '🩸 血月', col: '#f43f5e', tags: ['血月狂暴', '極致毀滅'] },
    H10: { elem: '🔥 龍炎', col: '#f5d076', tags: ['全屏劍雨', '劍神降臨'] }
  };

  /* ---------- 輪盤、任務、在線、基金、累儲、累簽設定 ---------- */
  const WHEEL_PRIZES = [
    { id: 'W1', ico: '💎', name: '鑽石 ×1200', type: 'dia',    val: 1200,  r: 'UR',  w: 4  },
    { id: 'W2', ico: '🔮', name: '裝備箱 ×80', type: 'chests', val: 80,    r: 'SSR', w: 11 },
    { id: 'W3', ico: '💎', name: '鑽石 ×500',  type: 'dia',    val: 500,   r: 'SSR', w: 13 },
    { id: 'W4', ico: '💠', name: '覺醒石 ×12', type: 'stones', val: 12,    r: 'SR',  w: 16 },
    { id: 'W5', ico: '💎', name: '鑽石 ×250',  type: 'dia',    val: 250,   r: 'SR',  w: 18 },
    { id: 'W6', ico: '🔮', name: '裝備箱 ×35', type: 'chests', val: 35,    r: 'R',   w: 18 },
    { id: 'W7', ico: '💠', name: '覺醒石 ×6',  type: 'stones', val: 6,     r: 'R',   w: 12 },
    { id: 'W8', ico: '💰', name: '金幣 ×100K', type: 'gold',   val: 100000, r: 'N',  w: 8  }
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
    { need: 99,   title: '累儲 NT$99 啟航禮',  dia: 1000,  chests: 80,  stones: 10, heroId: '' },
    { need: 290,  title: '累儲 NT$290 進階禮', dia: 2500,  chests: 180, stones: 20, heroId: '' },
    { need: 890,  title: '累儲 NT$890 炎姬禮', dia: 4000,  chests: 300, stones: 35, heroId: 'H7' },
    { need: 1990, title: '累儲 NT$1990 血皇禮', dia: 8000,  chests: 600, stones: 60, heroId: 'H9' },
    { need: 3990, title: '累儲 NT$3990 龍帝禮', dia: 15000, chests: 1000, stones: 100, heroId: 'H10' }
  ];

  const MINI_BANNERS = [
    { title: '在線領豪禮', sub: '滿20分送鑽＋神域幣', grad: 'linear-gradient(125deg,#0f766e,#1d4ed8 55%,#6d28d9)', act: () => P1UI.openOnline() },
    { title: '女武神十連', sub: 'UR 龍帝召喚保底 UP', grad: 'linear-gradient(125deg,#1d4ed8,#7e22ce 55%,#be185d)', act: () => openModal('gachaModal') },
    { title: '5500% 基金', sub: '等級達標免費＋尊榮領', grad: 'linear-gradient(125deg,#92400e,#be123c 55%,#581c87)', act: () => P1UI.openShop('fund') }
  ];

  /* ---------- 工具與雲端＋本機雙向同步狀態 (v3Meta) ---------- */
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
      afkLastClaimMs: Date.now() - 180000, // 首次預載 3 分鐘收益讓玩家立刻體驗領箱爽感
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
      // 合併已領紀錄避免未同步時重複領取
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

  /* ==================== 1. 注入樣式 ==================== */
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

      .p1-bg {
        position: absolute; inset: -12px; z-index: 0;
        background-size: cover; background-position: center 35%;
        filter: brightness(0.62) saturate(1.18) blur(2px); transform: scale(1.06);
        transition: background-image 0.4s ease;
      }
      .p1-bg-overlay {
        position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background:
          radial-gradient(circle at 50% 34%, rgba(168, 85, 247, 0.22) 0%, rgba(10, 14, 28, 0.34) 55%, rgba(5, 7, 15, 0.92) 100%),
          linear-gradient(180deg, rgba(5, 8, 18, 0.84) 0%, rgba(5, 8, 18, 0.05) 25%, rgba(5, 8, 18, 0.08) 68%, rgba(5, 8, 18, 0.96) 100%);
      }
      .p1-hero-stage {
        position: absolute; inset: 0; z-index: 2;
        display: flex; align-items: flex-end; justify-content: center;
        padding-bottom: 66px; overflow: hidden; cursor: pointer;
      }
      .p1-hero-aura {
        position: absolute; width: 320px; height: 320px; bottom: 90px; border-radius: 50%;
        background: radial-gradient(circle, rgba(245, 208, 118, 0.28), rgba(244, 114, 182, 0.16) 48%, transparent 72%);
        animation: p1AuraBreath 3.6s ease-in-out infinite; pointer-events: none;
      }
      @keyframes p1AuraBreath { 0%,100%{transform:scale(0.94);opacity:0.65} 50%{transform:scale(1.1);opacity:1} }
      .p1-hero-img {
        position: relative; z-index: 2; height: 75%; max-height: 540px; max-width: 96%;
        object-fit: contain; object-position: center bottom;
        filter: drop-shadow(0 16px 32px rgba(0, 0, 0, 0.78));
        transform-origin: center bottom; animation: p1HeroFloat 3.8s ease-in-out infinite;
        transition: transform 0.2s ease, opacity 0.25s ease;
      }
      .p1-hero-img.fullbleed { width: 100%; height: 100%; max-height: none; max-width: none; object-fit: cover; object-position: center 18%; animation: none; }
      .p1-hero-img.bounce { animation: none; transform: scale(1.04) translateY(-6px); }
      @keyframes p1HeroFloat { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-6px) scale(1.012)} }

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
        position: absolute; left: 16px; right: 16px; bottom: 96px; z-index: 11; pointer-events: none;
        background: rgba(10, 14, 28, 0.88); backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.52); border-radius: 12px;
        padding: 7px 12px; font-size: 11.5px; font-weight: 700; color: #fef3c7; text-align: center;
        opacity: 0; transform: translateY(8px); transition: opacity 0.24s, transform 0.24s;
      }
      .p1-hero-bubble.show { opacity: 1; transform: translateY(0); }

      /* 底部導覽 ＋ 即時掛機寶箱 ＋ 進入戰場（對齊影片 01:32 右下結構） */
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

      /* ✦ 恭喜獲得 ✦ 金光頒獎彈窗（複製影片 01:52） */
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

      /* B. 全屏女武神鑑賞室（升級元素＋定位標籤＋技能說明卡） */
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

      /* C. 神域饋贈・橫向 3 視窗輪盤（複製影片 01:40-01:50） */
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

  /* ==================== 2. 注入精簡大廳與核心彈窗 ==================== */
  function injectDOM() {
    const app = document.querySelector('.app');
    if (!app || document.getElementById('p1Lobby')) return;

    const lobby = document.createElement('div');
    lobby.id = 'p1Lobby';
    lobby.innerHTML = `
      <div class="p1-bg" id="p1LobbyBg"></div>
      <div class="p1-bg-overlay"></div>

      <div class="p1-hero-stage" id="p1HeroStage">
        <div class="p1-hero-aura"></div>
        <img class="p1-hero-img" id="p1LobbyHeroImg" src="" alt="" />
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
        <!-- 左側：1 活動/在線輪播卡 ＋ 2×2 核心高頻活動 -->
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

        <!-- 右側 5 鈕（story-engine.js 自動在互動前掛入 📖 劇情） -->
        <div class="p1-right-col">
          <button class="p1-rbtn" onclick="P1UI.openShop('recharge')"><span class="ri">💎</span><span class="rl">儲值</span><span class="red-dot" id="p1DotShop"></span></button>
          <button class="p1-rbtn" onclick="openModal('rankModal')"><span class="ri">🏆</span><span class="rl">排行</span></button>
          <button class="p1-rbtn" onclick="openModal('pvpModal')"><span class="ri">⚔️</span><span class="rl">競技</span><span class="red-dot" id="p1DotPvp"></span></button>
          <button class="p1-rbtn" onclick="openModal('guildModal')"><span class="ri">🛡️</span><span class="rl">公會</span><span class="red-dot" id="p1DotGuild"></span></button>
          <button class="p1-rbtn pink" onclick="openInteractModal()"><span class="ri">💖</span><span class="rl">互動</span></button>
        </div>
      </div>

      <div class="p1-hero-bubble" id="p1HeroBubble"></div>

      <div class="p1-bottom">
        <div class="p1-nav-left">
          <button class="p1-nav-tab" onclick="P1UI.openHeroGallery()"><span class="ni">👑</span><span>女武神</span><span class="red-dot" id="p1DotHero"></span></button>
          <button class="p1-nav-tab" onclick="openModal('upgradeModal')"><span class="ni">💪</span><span>強化</span></button>
          <button class="p1-nav-tab" onclick="openModal('petModal')"><span class="ni">🐾</span><span>寵物</span><span class="red-dot" id="p1DotPet"></span></button>
          <button class="p1-nav-tab" onclick="openModal('gachaModal')"><span class="ni">✨</span><span>召喚</span></button>
        </div>
        <!-- 影片同款即時掛機寶箱 -->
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
      <!-- ✦ 恭喜獲得 ✦ 通用頒獎視窗 -->
      <div id="p1RewardOverlay" onclick="P1UI.closeReward()">
        <div class="p1-rew-box">
          <div class="p1-rew-head" id="p1RewTitle">✦ 恭喜獲得 ✦</div>
          <div class="p1-rew-grid" id="p1RewGrid"></div>
          <div style="font-size:11px;color:#cbd5e1;letter-spacing:1px;">點擊任意位置關閉</div>
        </div>
      </div>

      <!-- 掛機寶箱預覽與領取 -->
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

      <!-- 在線獎勵視窗 -->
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

      <!-- A. 七日簽到 ＋ 累簽里程碑 ＋ 每日活躍 -->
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

      <!-- B. 全屏女武神鑑賞室 -->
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

      <!-- C. 神域饋贈・橫向 3 視窗輪盤 -->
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

      <!-- D. 開服慶典 6 宮格總覽牆 -->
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

      <!-- E. 儲值／基金／累儲／免費補給／序號 5 分頁殿堂 -->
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

    const heroStage = document.getElementById('p1HeroStage');
    if (heroStage) {
      heroStage.addEventListener('click', () => {
        if (!window.G || !G.ready || !G.data) return;
        if (typeof initAudio === 'function') initAudio();
        const img = document.getElementById('p1LobbyHeroImg');
        if (img && !img.classList.contains('fullbleed')) {
          img.classList.add('bounce'); setTimeout(() => img.classList.remove('bounce'), 260);
        }
        const hid = G.data.activeHero || 'H1';
        const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
        const sk = sid && typeof getSkinInfo === 'function' ? getSkinInfo(sid) : null;
        const vp = (window.HERO_VOICES && HERO_VOICES[hid]) || { idle: '指揮官，隨時準備出發！' };
        const line = (sk && sk.idle) || vp.idle;
        const bub = document.getElementById('p1HeroBubble');
        if (bub) {
          bub.textContent = `「${line}」`; bub.classList.add('show');
          clearTimeout(P1.bubbleTimer); P1.bubbleTimer = setTimeout(() => bub.classList.remove('show'), 3600);
        }
        if (typeof speakHeroLine === 'function') speakHeroLine(hid, line, 'idle', 0, sid, null);
      });
    }
  }

  /* ==================== 3. 大廳同步、掛機計時與舊彈窗接管 ==================== */
  async function detectLobbyBg() {
    const candidates = ['bg/lobby.jpg', 'bg/lobby.png', 'bg/lobby.webp'];
    if (typeof probeMedia === 'function') {
      for (const p of candidates) { if (await probeMedia(p)) { P1.lobbyBgUrl = p; break; } }
    }
    const bgEl = document.getElementById('p1LobbyBg');
    if (bgEl) {
      const url = P1.lobbyBgUrl || (window.ART_ASSETS && ART_ASSETS.bgLava) || '';
      if (url) bgEl.style.backgroundImage = `url('${url}')`;
      if (P1.lobbyBgUrl) bgEl.style.filter = 'brightness(0.84) saturate(1.08)';
    }
  }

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

    const hid = d.activeHero || 'H1';
    const heroUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(hid) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[hid]) || '');
    const heroImg = document.getElementById('p1LobbyHeroImg');
    if (heroImg && heroUrl && heroImg.getAttribute('data-url') !== heroUrl) {
      heroImg.setAttribute('data-url', heroUrl);
      heroImg.src = heroUrl;
      heroImg.classList.toggle('fullbleed', /^data:image\/jpeg/i.test(heroUrl) || /\.jpe?g(\?|$)/i.test(heroUrl));
    }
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
      if (id === 'heroModal') return P1UI.openHeroGallery();
      if (id === 'shopModal') return P1UI.openShop('recharge');
      if (id === 'dailyModal') return P1UI.openSign('active');
      return origOpen.apply(this, arguments);
    };
  }

  /* ==================== 4. 渲染各系統視窗 ==================== */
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

  /* ==================== 5. 對外 API ==================== */
  window.P1UI = {
    closeReward() {
      const ov = document.getElementById('p1RewardOverlay');
      if (ov) ov.classList.remove('open');
    },
    enterBattle() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('equip');
      P1.inLobby = false;
      const el = document.getElementById('p1Lobby'); if (el) el.classList.add('hidden');
    },
    enterLobby() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('flip');
      P1.inLobby = true; syncLobbyHUD();
      const el = document.getElementById('p1Lobby'); if (el) el.classList.remove('hidden');
    },
    clickMiniBanner() {
      const b = MINI_BANNERS[P1.bannerIdx % MINI_BANNERS.length];
      if (b && typeof b.act === 'function') b.act();
    },

    // 掛機寶箱
    openAfk() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

    // 在線獎勵
    openOnline() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

    // 簽到與累簽
    openSign(tab = 'sign') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

    // 女武神殿堂
    openHeroGallery(hid) {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

    // 神域輪盤
    openWheel(tab = 'spin') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

    // 開服慶典牆
    openLaunch() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderHubModal();
      const m = document.getElementById('p1LaunchModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },

    // 儲值／基金／累儲／免費補給
    openShop(tab = 'recharge') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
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

  /* ==================== 6. 啟動與每秒計時 ==================== */
  function bootWhenReady() {
    P1.eventEndTs = getEventEndTs();
    injectStyles();
    injectDOM();
    renderMiniBanner();
    hookLegacyModals();

    const waitTimer = setInterval(() => {
      if (window.G && G.ready && G.data) {
        clearInterval(waitTimer);
        if (P1.initDone) return;
        P1.initDone = true;
        hookLegacyModals();
        detectLobbyBg();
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
      }
    }, 150);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootWhenReady);
  else bootWhenReady();
})();