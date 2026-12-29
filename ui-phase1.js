/* ============================================================================
 * ⚔️ 緋紅女武神 RPG — V2.0 商業二遊旗艦全面改版 (ui-phase1.js)
 * 1. 精簡大廳（移除多餘按鈕與 GM 節點、左上活動輪播橫幅）
 * 2. 全屏女武神鑑賞室（底部圓形頭像橫滑＋滿版立繪＋技能圖示＋圖鑑整合）
 * 3. 神域饋贈（橫向減速輪盤抽獎＋任務領神域幣＋跳過動畫）
 * 4. 開服慶典 6 宮格活動牆 ＋ 七日金卡簽到＆每日活躍整合頁
 * 5. 商業儲值殿堂（雙倍鑽石／雙月卡／等級成長基金／每日免費特惠／限定時裝）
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
    heroViewId: 'H1',
    heroTab: 'gallery',
    shopTab: 'recharge',
    wheelTab: 'spin',
    wheelSpinning: false,
    wheelSkip: false,
    wheelIdx: 0,
    wheelTimer: null,
    initDone: false
  };

  const WHEEL_PRIZES = [
    { id: 'W1', ico: '💎', name: '鑽石 ×1200',  type: 'dia',    val: 1200,  r: 'UR',  w: 4  },
    { id: 'W2', ico: '💎', name: '鑽石 ×500',   type: 'dia',    val: 500,   r: 'SSR', w: 12 },
    { id: 'W3', ico: '🔮', name: '裝備箱 ×60',  type: 'chests', val: 60,    r: 'SSR', w: 14 },
    { id: 'W4', ico: '💠', name: '覺醒石 ×12',  type: 'stones', val: 12,    r: 'SR',  w: 16 },
    { id: 'W5', ico: '💎', name: '鑽石 ×250',   type: 'dia',    val: 250,   r: 'SR',  w: 18 },
    { id: 'W6', ico: '🔮', name: '裝備箱 ×30',  type: 'chests', val: 30,    r: 'R',   w: 18 },
    { id: 'W7', ico: '💠', name: '覺醒石 ×6',   type: 'stones', val: 6,     r: 'R',   w: 10 },
    { id: 'W8', ico: '💰', name: '金幣 ×80K',   type: 'gold',   val: 80000, r: 'N',   w: 8  }
  ];

  const WHEEL_TASKS = [
    { id: 'WT_SIGN',   name: '完成今日簽到',       type: 'sign',   target: 1,   coins: 1 },
    { id: 'WT_STG3',   name: '推進戰場至第 3 關',  type: 'stage',  target: 3,   coins: 1 },
    { id: 'WT_STG10',  name: '推進戰場至第 10 關', type: 'stage',  target: 10,  coins: 2 },
    { id: 'WT_STG25',  name: '推進戰場至第 25 關', type: 'stage',  target: 25,  coins: 2 },
    { id: 'WT_CH20',   name: '累計開啟 20 個裝備箱', type: 'chests', target: 20, coins: 1 },
    { id: 'WT_CH100',  name: '累計開啟 100 個裝備箱', type: 'chests', target: 100, coins: 2 },
    { id: 'WT_KILL50', name: '累計擊殺 50 隻魔物', type: 'kills',  target: 50,  coins: 1 },
    { id: 'WT_PULL11', name: '累計召喚 11 次女武神', type: 'pulls', target: 11,  coins: 2 }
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

  const MINI_BANNERS = [
    { title: '女武神十連', sub: 'UR 龍帝召喚保底 UP', grad: 'linear-gradient(125deg,#1d4ed8,#7e22ce 55%,#be185d)', act: () => openModal('gachaModal') },
    { title: '神域饋贈',   sub: '完成任務免費抽豪禮', grad: 'linear-gradient(125deg,#0f766e,#1d4ed8 55%,#6d28d9)', act: () => P1UI.openWheel() },
    { title: '成長基金',   sub: '達標最高 5500% 返利', grad: 'linear-gradient(125deg,#92400e,#be123c 55%,#581c87)', act: () => P1UI.openShop('pass') }
  ];

  /* ---------- 安全讀取主程式常數與本機存檔 ---------- */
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

  function lsGet(name, fb) {
    try { return JSON.parse(localStorage.getItem(`valk_v2_${name}_${getUidKey()}`) || 'null') ?? fb; } catch { return fb; }
  }
  function lsSet(name, val) {
    try { localStorage.setItem(`valk_v2_${name}_${getUidKey()}`, JSON.stringify(val)); } catch {}
  }

  function getWheelState() {
    const st = lsGet('wheel', { coins: 1, claimed: {} });
    if (typeof st.coins !== 'number') st.coins = 1;
    if (!st.claimed || typeof st.claimed !== 'object') st.claimed = {};
    return st;
  }
  function saveWheelState(st) { lsSet('wheel', st); }

  function getFundState() {
    const st = lsGet('fund', { free: {}, vip: {} });
    if (!st.free) st.free = {};
    if (!st.vip) st.vip = {};
    return st;
  }
  function saveFundState(st) { lsSet('fund', st); }

  function getTodayStr() {
    return (window.G && G.data && G.data.dailyDate) || new Date().toISOString().slice(0, 10);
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
    const ws = getWheelState();
    if (ws.coins > 0) return true;
    return WHEEL_TASKS.some(t => !ws.claimed[t.id] && getWheelTaskProg(t) >= t.target);
  }
  function hasFundNotice() {
    if (!window.G || !G.data) return false;
    const lv = Number(G.data.lv) || 1;
    const vipUnlocked = (typeof getVipLevel === 'function' ? getVipLevel(G.data.vipExp) : 0) >= 1;
    const fs = getFundState();
    return GROWTH_FUND_TIERS.some(t => lv >= t.lv && (!fs.free[t.lv] || (vipUnlocked && !fs.vip[t.lv])));
  }
  function hasFreeDailyPack() {
    return lsGet('daily_free_date', '') !== getTodayStr();
  }

  /* ==================== 1. 注入完整商業二遊 CSS ==================== */
  function injectStyles() {
    if (document.getElementById('p1-phase1-style')) return;
    const style = document.createElement('style');
    style.id = 'p1-phase1-style';
    style.textContent = `
      /* --- 沉浸式精簡大廳 --- */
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
        padding-bottom: 64px; overflow: hidden; cursor: pointer;
      }
      .p1-hero-aura {
        position: absolute; width: 320px; height: 320px; bottom: 90px; border-radius: 50%;
        background: radial-gradient(circle, rgba(245, 208, 118, 0.28), rgba(244, 114, 182, 0.16) 48%, transparent 72%);
        animation: p1AuraBreath 3.6s ease-in-out infinite; pointer-events: none;
      }
      @keyframes p1AuraBreath { 0%,100%{transform:scale(0.94);opacity:0.65} 50%{transform:scale(1.1);opacity:1} }
      .p1-hero-img {
        position: relative; z-index: 2; height: 76%; max-height: 540px; max-width: 96%;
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
      .p1-top-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
      .p1-prof {
        display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1;
        background: linear-gradient(90deg, rgba(12, 18, 34, 0.86), rgba(12, 18, 34, 0.32));
        border: 1px solid rgba(245, 208, 118, 0.32); border-radius: 14px; padding: 4px 9px 4px 5px;
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); cursor: pointer;
      }
      .p1-lv-badge {
        min-width: 44px; height: 38px; padding: 0 6px; border-radius: 11px; flex-shrink: 0;
        background: linear-gradient(155deg, #2a3454, #0d1324); border: 1.5px solid #f5d076;
        box-shadow: 0 0 12px rgba(245, 208, 118, 0.25);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
      }
      .p1-lv-num { font-size: 11px; font-weight: 900; color: #fef3c7; line-height: 1; }
      .p1-lv-lbl { font-size: 7px; font-weight: 800; color: #f5d076; letter-spacing: 0.5px; margin-top: 2px; }
      .p1-prof-info { min-width: 0; flex: 1; }
      .p1-prof-line1 { display: flex; align-items: center; gap: 4px; }
      .p1-srv { background: rgba(37, 99, 235, 0.55); border: 1px solid rgba(147, 197, 253, 0.45); color: #dbeafe; font-size: 8.5px; font-weight: 800; padding: 0 4px; border-radius: 4px; flex-shrink: 0; }
      .p1-name { font-size: 12px; font-weight: 800; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .p1-vip { background: linear-gradient(135deg, #be123c, #b45309); color: #fef3c7; font-size: 8px; font-weight: 900; padding: 0 4px; border-radius: 4px; border: 1px solid rgba(245, 208, 118, 0.65); flex-shrink: 0; display: none; }
      .p1-cp { font-size: 11px; font-weight: 900; color: #f5d076; margin-top: 1px; display: flex; align-items: center; gap: 4px; font-variant-numeric: tabular-nums; }

      .p1-res-grp { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .p1-res-pill {
        display: flex; align-items: center; gap: 3px;
        background: rgba(9, 13, 25, 0.86); border: 1px solid rgba(245, 208, 118, 0.28);
        border-radius: 99px; padding: 3px 7px; font-size: 10px; font-weight: 800;
        backdrop-filter: blur(8px); cursor: pointer; font-variant-numeric: tabular-nums;
      }
      .p1-plus { width: 15px; height: 15px; border-radius: 50%; margin-left: 2px; background: linear-gradient(135deg, #f5d076, #b8893a); color: #181207; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 900; }
      .p1-icon-btn { width: 28px; height: 28px; border-radius: 9px; background: rgba(16, 23, 42, 0.88); border: 1px solid rgba(245, 208, 118, 0.3); color: #f8fafc; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }

      .p1-chat-strip {
        display: flex; align-items: center; gap: 6px; padding: 4px 10px;
        background: rgba(9, 13, 26, 0.68); border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 99px; backdrop-filter: blur(8px); cursor: pointer; font-size: 10px; color: #e2e8f0;
      }
      .p1-chat-tag { color: #34d399; font-weight: 800; flex-shrink: 0; }
      .p1-chat-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }

      /* 左右精簡功能區 */
      .p1-mid { position: relative; z-index: 10; flex: 1; display: flex; justify-content: space-between; align-items: flex-start; padding: 4px 10px; pointer-events: none; }
      .p1-left-col { display: flex; flex-direction: column; gap: 9px; width: 118px; pointer-events: auto; }
      .p1-banner-mini {
        position: relative; height: 54px; border-radius: 12px; overflow: hidden; cursor: pointer;
        border: 1.5px solid rgba(245, 208, 118, 0.68); box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
        display: flex; flex-direction: column; justify-content: center; padding: 6px 8px;
        transition: background 0.35s ease;
      }
      .p1-banner-mini img { position: absolute; right: -4px; bottom: -6px; width: 56px; height: 56px; object-fit: contain; opacity: 0.92; pointer-events: none; }
      .p1-bm-title { position: relative; z-index: 2; font-size: 12px; font-weight: 900; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,0.75); }
      .p1-bm-sub { position: relative; z-index: 2; font-size: 8px; font-weight: 800; color: #fde68a; margin-top: 1px; }
      .p1-bm-dots { position: absolute; left: 8px; bottom: 4px; z-index: 2; display: flex; gap: 3px; }
      .p1-bm-dots i { display: block; width: 4px; height: 4px; border-radius: 50%; background: rgba(255,255,255,0.35); }
      .p1-bm-dots i.on { width: 10px; border-radius: 99px; background: #fef08a; }

      .p1-act-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 6px; }
      .p1-act-item { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; background: none; border: none; padding: 0; cursor: pointer; color: #f8fafc; }
      .p1-act-orb {
        width: 44px; height: 44px; border-radius: 13px; position: relative;
        background: radial-gradient(circle at 30% 20%, rgba(45, 58, 96, 0.92), rgba(11, 16, 30, 0.94));
        border: 1.5px solid rgba(245, 208, 118, 0.52);
        box-shadow: 0 5px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.22);
        display: flex; align-items: center; justify-content: center; font-size: 20px; transition: transform 0.12s;
      }
      .p1-act-item:active .p1-act-orb { transform: scale(0.91); }
      .p1-act-orb.gold { background: radial-gradient(circle at 30% 20%, #92400e, #1f1407); border-color: #f5d076; }
      .p1-act-orb.pink { background: radial-gradient(circle at 30% 20%, #9d174d, #24091b); border-color: #f472b6; }
      .p1-act-orb.blue { background: radial-gradient(circle at 30% 20%, #1e40af, #0b1433); border-color: #60a5fa; }
      .p1-act-orb.teal { background: radial-gradient(circle at 30% 20%, #0f766e, #082026); border-color: #2dd4bf; }
      .p1-act-lbl { font-size: 9.5px; font-weight: 800; color: #fef3c7; text-shadow: 0 1px 4px #000, 0 0 6px #000; line-height: 1.1; }
      .p1-act-cd { font-size: 8px; font-weight: 800; color: #7dd3fc; background: rgba(6, 10, 22, 0.78); padding: 0 4px; border-radius: 4px; }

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
        position: absolute; left: 16px; right: 16px; bottom: 86px; z-index: 11; pointer-events: none;
        background: rgba(10, 14, 28, 0.88); backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.52); border-radius: 12px;
        padding: 7px 12px; font-size: 11.5px; font-weight: 700; color: #fef3c7; text-align: center;
        opacity: 0; transform: translateY(8px); transition: opacity 0.24s, transform 0.24s;
      }
      .p1-hero-bubble.show { opacity: 1; transform: translateY(0); }

      /* 底部導覽＋進入戰場 */
      .p1-bottom {
        position: relative; z-index: 12;
        padding: 8px 10px calc(env(safe-area-inset-bottom, 8px) + 10px);
        display: flex; align-items: flex-end; justify-content: space-between; gap: 8px;
        background: linear-gradient(0deg, rgba(4, 6, 14, 0.96) 0%, rgba(4, 6, 14, 0.62) 68%, transparent 100%);
      }
      .p1-nav-left { display: flex; gap: 6px; flex: 1; }
      .p1-nav-tab {
        flex: 1; height: 48px; border-radius: 12px; position: relative;
        background: linear-gradient(180deg, rgba(24, 33, 58, 0.88), rgba(10, 14, 26, 0.94));
        border: 1px solid rgba(245, 208, 118, 0.28); color: #f1f5f9; font-size: 9.5px; font-weight: 800;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 0;
      }
      .p1-nav-tab .ni { font-size: 16px; line-height: 1; }
      .p1-nav-tab:active { transform: scale(0.94); }

      .p1-battle-cta {
        position: relative; width: 142px; height: 58px; border-radius: 16px; flex-shrink: 0;
        background: linear-gradient(135deg, #b45309 0%, #e11d48 52%, #7e22ce 100%);
        border: 1.5px solid #f5d076; color: #fff; cursor: pointer; padding: 0 10px;
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        animation: p1CtaPulse 2.4s ease-in-out infinite;
      }
      .p1-battle-cta:active { transform: scale(0.95); }
      @keyframes p1CtaPulse { 0%,100%{box-shadow:0 6px 20px rgba(225,29,72,0.42),0 0 12px rgba(245,208,118,0.35)} 50%{box-shadow:0 6px 26px rgba(225,29,72,0.65),0 0 22px rgba(245,208,118,0.72)} }
      .p1-cta-orb { width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0; background: radial-gradient(circle at 35% 30%, #fef08a, #f59e0b 55%, #7c2d12); border: 1.5px solid #fffbeb; display: flex; align-items: center; justify-content: center; font-size: 18px; }
      .p1-cta-txt { text-align: left; min-width: 0; }
      .p1-cta-main { font-size: 13px; font-weight: 900; color: #fffbeb; line-height: 1.1; }
      .p1-cta-sub { font-size: 9px; font-weight: 800; color: #fde68a; margin-top: 2px; white-space: nowrap; }

      #p1BackLobbyBtn {
        position: absolute; left: 8px; bottom: 8px; z-index: 9;
        background: linear-gradient(135deg, rgba(20, 28, 52, 0.9), rgba(88, 28, 135, 0.88));
        border: 1px solid rgba(245, 208, 118, 0.65); color: #fef3c7; border-radius: 99px;
        padding: 4px 10px; font-size: 10px; font-weight: 900; display: flex; align-items: center; gap: 4px;
        cursor: pointer; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55); backdrop-filter: blur(8px);
      }

      /* ==================== 共用商業彈窗框架 ==================== */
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
        font-size: 22px; font-weight: 900; letter-spacing: 2px;
        background: linear-gradient(180deg, #fffbeb 0%, #f5d076 52%, #b8893a 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.85));
      }
      .p1-gold-cta {
        position: relative; z-index: 3; width: 100%; padding: 10px 14px; border-radius: 99px;
        background: linear-gradient(180deg, #fef08a 0%, #f5d076 48%, #c6923a 100%);
        border: 1.5px solid #fffbeb; color: #2a1805; font-size: 13.5px; font-weight: 900;
        letter-spacing: 0.8px; cursor: pointer; box-shadow: 0 8px 22px rgba(245, 208, 118, 0.34);
      }
      .p1-gold-cta:disabled { background: rgba(30, 41, 59, 0.85); border-color: rgba(148, 163, 184, 0.35); color: #94a3b8; box-shadow: none; cursor: default; }
      .p1-scroll { overflow-y: auto; -webkit-overflow-scrolling: touch; flex: 1; }
      .p1-seg-tabs {
        display: flex; gap: 4px; background: rgba(7, 10, 20, 0.78); padding: 3px;
        border-radius: 11px; border: 1px solid rgba(245, 208, 118, 0.22); margin-bottom: 10px;
      }
      .p1-seg-btn {
        flex: 1; background: transparent; color: #94a3b8; border: 1px solid transparent;
        border-radius: 8px; padding: 6px 4px; font-size: 11px; font-weight: 800; cursor: pointer;
      }
      .p1-seg-btn.active {
        background: linear-gradient(135deg, rgba(190, 18, 60, 0.88), rgba(180, 83, 9, 0.88));
        color: #fffbeb; border-color: rgba(245, 208, 118, 0.65);
      }

      /* ==================== A. 七日簽到 ＋ 每日活躍 ==================== */
      .p1-sign-panel { background: radial-gradient(circle at 50% 15%, #2c2046 0%, #10162a 55%, #070a14 100%); padding: 14px 12px 15px; }
      .p1-sign-bg-hero { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 240px; height: 240px; object-fit: contain; opacity: 0.28; pointer-events: none; }
      .p1-sign-row { position: relative; z-index: 3; display: grid; gap: 7px; margin-bottom: 13px; }
      .p1-sign-row.r4 { grid-template-columns: repeat(4, 1fr); }
      .p1-sign-row.r3 { grid-template-columns: 1fr 1fr 1.28fr; margin-bottom: 14px; }
      .p1-day-card {
        position: relative; border-radius: 34px 34px 14px 14px; padding: 9px 4px 8px; text-align: center; cursor: pointer;
        background: linear-gradient(180deg, rgba(46, 36, 24, 0.92) 0%, rgba(16, 18, 30, 0.94) 60%, rgba(245, 208, 118, 0.16) 100%);
        border: 1.5px solid rgba(245, 208, 118, 0.45); box-shadow: 0 8px 18px rgba(0, 0, 0, 0.55);
      }
      .p1-day-card.stagger-up { transform: translateY(-5px); }
      .p1-day-card.stagger-dn { transform: translateY(5px); }
      .p1-day-card.day7 { background: linear-gradient(180deg, rgba(136, 19, 55, 0.92), rgba(45, 16, 44, 0.95) 58%, rgba(245, 208, 118, 0.30)); border-color: #f5d076; }
      .p1-day-card.ready { border-color: #fffbeb; box-shadow: 0 0 22px rgba(245, 208, 118, 0.65); }
      .p1-day-card.claimed { opacity: 0.52; filter: saturate(0.55); }
      .p1-day-num { width: 26px; height: 26px; margin: 0 auto 5px; border-radius: 50%; border: 1px solid rgba(245, 208, 118, 0.65); background: rgba(10, 12, 22, 0.85); font-size: 13px; font-weight: 900; color: #fef3c7; display: flex; align-items: center; justify-content: center; }
      .p1-day-ico { width: 42px; height: 42px; margin: 0 auto 4px; border-radius: 10px; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(245, 208, 118, 0.5); display: flex; flex-direction: column; align-items: center; justify-content: center; }
      .p1-day-dia { font-size: 10px; font-weight: 900; color: #7dd3fc; line-height: 1.1; }
      .p1-day-extra { font-size: 8.5px; font-weight: 700; color: #fde68a; }
      .p1-day-stamp { margin-top: 3px; font-size: 8.5px; font-weight: 900; padding: 1px 5px; border-radius: 99px; display: inline-block; }
      .p1-day-stamp.ok { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; }
      .p1-day-stamp.now { background: linear-gradient(90deg, #f5d076, #f59e0b); color: #181207; }
      .p1-day-stamp.lock { color: #94a3b8; }

      /* ==================== B. 全屏女武神鑑賞室 (影片 00:08-01:25) ==================== */
      .p1-hero-panel {
        height: 90dvh; background: radial-gradient(circle at 50% 28%, #2a1746 0%, #0d1326 55%, #050811 100%);
        padding: 12px 12px 10px;
      }
      .p1-hg-stage {
        position: relative; flex: 1; min-height: 230px; border-radius: 16px; overflow: hidden;
        background: radial-gradient(circle at 50% 55%, rgba(245, 208, 118, 0.16), rgba(7, 10, 22, 0.88) 70%);
        border: 1px solid rgba(245, 208, 118, 0.34); margin-bottom: 8px;
        display: flex; align-items: flex-end; justify-content: center;
      }
      .p1-hg-art {
        height: 94%; max-width: 92%; object-fit: contain; object-position: center bottom;
        filter: drop-shadow(0 12px 26px rgba(0, 0, 0, 0.85)); transition: transform 0.25s ease, filter 0.25s ease;
      }
      .p1-hg-art.locked { filter: grayscale(0.92) brightness(0.55) drop-shadow(0 10px 20px #000); }
      .p1-hg-art.fullbleed { width: 100%; height: 100%; max-width: none; object-fit: cover; object-position: center 18%; }
      .p1-hg-tl { position: absolute; top: 9px; left: 9px; z-index: 4; display: flex; flex-direction: column; gap: 4px; }
      .p1-hg-rbadge {
        display: inline-block; width: fit-content; font-size: 13px; font-weight: 900; font-style: italic;
        padding: 1px 10px; border-radius: 7px; color: #090d16; letter-spacing: 1px;
      }
      .p1-hg-name { font-size: 18px; font-weight: 900; color: #fffbeb; text-shadow: 0 2px 8px #000; }
      .p1-hg-tags { display: flex; gap: 4px; flex-wrap: wrap; }
      .p1-hg-tag { font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 99px; background: rgba(10, 14, 28, 0.82); border: 1px solid rgba(245, 208, 118, 0.42); color: #fde68a; }
      .p1-hg-tr { position: absolute; top: 9px; right: 9px; z-index: 4; display: flex; flex-direction: column; gap: 5px; align-items: flex-end; }
      .p1-hg-pill {
        background: linear-gradient(135deg, rgba(219, 39, 119, 0.9), rgba(126, 34, 206, 0.9));
        border: 1px solid #f5d076; color: #fffbeb; border-radius: 99px;
        padding: 4px 10px; font-size: 10px; font-weight: 900; cursor: pointer;
      }
      .p1-hg-info {
        background: rgba(10, 15, 30, 0.92); border: 1px solid rgba(245, 208, 118, 0.32);
        border-radius: 14px; padding: 9px 10px; margin-bottom: 8px;
      }
      .p1-hg-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 8px; }
      .p1-hg-stat { background: rgba(6, 9, 19, 0.78); border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 9px; padding: 5px 4px; text-align: center; }
      .p1-hg-stat span { display: block; font-size: 8.5px; color: #94a3b8; }
      .p1-hg-stat b { font-size: 11px; color: #fef3c7; }
      .p1-hg-skills { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 8px; }
      .p1-hg-sk {
        flex: 1; height: 42px; border-radius: 10px; background: radial-gradient(circle at 50% 25%, rgba(45, 58, 96, 0.9), rgba(10, 14, 26, 0.96));
        border: 1px solid rgba(245, 208, 118, 0.4); display: flex; flex-direction: column; align-items: center; justify-content: center;
        cursor: pointer; font-size: 15px; line-height: 1;
      }
      .p1-hg-sk span { font-size: 8px; font-weight: 800; color: #cbd5e1; margin-top: 2px; }
      .p1-hg-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .p1-hg-strip { display: flex; gap: 7px; overflow-x: auto; padding: 3px 2px 2px; flex-shrink: 0; }
      .p1-hg-av {
        position: relative; width: 48px; height: 48px; border-radius: 50%; flex-shrink: 0;
        border: 2px solid rgba(148, 163, 184, 0.35); background: #090d1a; overflow: hidden; cursor: pointer;
        transition: transform 0.15s, border-color 0.15s;
      }
      .p1-hg-av.active { transform: scale(1.1); border-color: #fef08a; box-shadow: 0 0 14px rgba(245, 208, 118, 0.75); }
      .p1-hg-av.locked { filter: grayscale(0.95) brightness(0.55); }
      .p1-hg-av img { width: 100%; height: 100%; object-fit: cover; object-position: top center; }
      .p1-hg-av-tag { position: absolute; bottom: 0; left: 0; right: 0; background: rgba(6, 9, 18, 0.85); color: #f5d076; font-size: 7.5px; font-weight: 900; text-align: center; }

      /* ==================== C. 神域饋贈・橫向輪盤 (影片 01:40-01:51) ==================== */
      .p1-wheel-panel { background: radial-gradient(circle at 50% 10%, #1c3163 0%, #0d152c 52%, #070b17 100%); border-color: rgba(125, 211, 252, 0.65); padding: 14px 12px 15px; }
      .p1-wheel-reel {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
        background: rgba(6, 10, 22, 0.84); border: 1.5px solid rgba(125, 211, 252, 0.45);
        border-radius: 15px; padding: 9px; margin-bottom: 10px;
      }
      .p1-w-cell {
        position: relative; border-radius: 11px; padding: 8px 4px; text-align: center;
        background: linear-gradient(180deg, rgba(24, 34, 62, 0.92), rgba(10, 14, 28, 0.96));
        border: 1.5px solid rgba(148, 163, 184, 0.28); transition: transform 0.08s, border-color 0.08s, box-shadow 0.08s;
      }
      .p1-w-cell.lit {
        transform: scale(1.06); border-color: #fef08a !important;
        background: linear-gradient(180deg, rgba(180, 83, 9, 0.85), rgba(136, 19, 55, 0.9));
        box-shadow: 0 0 20px rgba(245, 208, 118, 0.85);
      }
      .p1-w-cell .wi { font-size: 22px; line-height: 1.1; }
      .p1-w-cell .wn { font-size: 9.5px; font-weight: 800; color: #fef3c7; margin-top: 3px; }

      /* ==================== D. 開服慶典 6 宮格活動牆 (影片 02:00) ==================== */
      .p1-hub-panel { background: radial-gradient(circle at 50% 15%, #1e3a8a 0%, #111938 48%, #070b18 100%); border-color: rgba(125, 211, 252, 0.65); padding: 15px 12px 15px; }
      .p1-hub-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
      .p1-hub-card {
        position: relative; height: 96px; border-radius: 14px; overflow: hidden; cursor: pointer;
        border: 1.5px solid rgba(245, 208, 118, 0.48); padding: 10px; text-align: left;
        display: flex; flex-direction: column; justify-content: space-between;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55); transition: transform 0.14s;
      }
      .p1-hub-card:active { transform: scale(0.96); }
      .p1-hub-card.wide { grid-column: span 2; height: 86px; }
      .p1-hub-bg-ico { position: absolute; right: 8px; bottom: -2px; font-size: 46px; opacity: 0.28; pointer-events: none; }
      .p1-hub-t { position: relative; z-index: 2; font-size: 14px; font-weight: 900; color: #fffbeb; text-shadow: 0 2px 6px #000; }
      .p1-hub-s { position: relative; z-index: 2; font-size: 10px; font-weight: 700; color: #e2e8f0; }
      .p1-hub-cd { position: relative; z-index: 2; font-size: 9px; font-weight: 800; color: #fde68a; background: rgba(0,0,0,0.45); padding: 1px 6px; border-radius: 99px; width: fit-content; }

      /* ==================== E. 商業儲值＆月卡＆成長基金殿堂 (影片 02:05-02:40) ==================== */
      .p1-shop-panel { height: 89dvh; background: linear-gradient(180deg, #1b1734 0%, #0c1020 55%, #060913 100%); padding: 13px 12px 14px; }
      .p1-pack-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
      .p1-pack-tile {
        position: relative; border-radius: 14px; padding: 10px 8px; text-align: center; cursor: pointer;
        background: linear-gradient(180deg, rgba(28, 36, 66, 0.92), rgba(11, 15, 28, 0.96));
        border: 1.5px solid rgba(245, 208, 118, 0.42); display: flex; flex-direction: column; justify-content: space-between; gap: 5px;
      }
      .p1-pack-ribbon {
        position: absolute; top: 0; left: 0; background: linear-gradient(90deg, #e11d48, #d97706);
        color: #fffbeb; font-size: 8.5px; font-weight: 900; padding: 2px 7px; border-radius: 12px 0 9px 0;
      }
      .p1-mcard-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 11px; }
      .p1-mcard {
        border-radius: 15px; padding: 10px 9px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px;
        border: 1.5px solid rgba(147, 197, 253, 0.55);
        background: linear-gradient(180deg, rgba(30, 58, 138, 0.78), rgba(14, 18, 36, 0.96));
      }
      .p1-mcard.gold { border-color: #f5d076; background: linear-gradient(180deg, rgba(136, 19, 55, 0.8), rgba(45, 22, 14, 0.96)); }
      .p1-mcard ul { margin: 0; padding-left: 14px; font-size: 9.5px; color: #e2e8f0; line-height: 1.55; }
      .p1-fund-row {
        display: grid; grid-template-columns: 62px 1fr 1fr; gap: 6px; align-items: center;
        background: rgba(14, 20, 38, 0.88); border: 1px solid rgba(245, 208, 118, 0.24);
        border-radius: 11px; padding: 7px 8px; margin-bottom: 6px;
      }
      .p1-fund-btn {
        border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 8px; padding: 6px 4px;
        background: rgba(20, 28, 50, 0.9); color: #e2e8f0; font-size: 10px; font-weight: 800; cursor: pointer; text-align: center;
      }
      .p1-fund-btn.ready { background: linear-gradient(135deg, #10b981, #047857); border-color: #a7f3d0; color: #fff; }
      .p1-fund-btn.vip-ready { background: linear-gradient(135deg, #f5d076, #c6923a); border-color: #fffbeb; color: #1f1305; }
      .p1-fund-btn.done { opacity: 0.5; cursor: default; }

      /* ==================== F. 首儲三日豪禮 ==================== */
      .p1-f3-panel { background: linear-gradient(155deg, #2d2016 0%, #19172b 52%, #0c0e1c 100%); padding: 15px 12px 15px; }
      .p1-f3-hero-row { display: flex; align-items: center; gap: 10px; margin-bottom: 11px; background: radial-gradient(circle at 22% 50%, rgba(245, 208, 118, 0.22), rgba(10, 14, 28, 0.65)); border: 1px solid rgba(245, 208, 118, 0.42); border-radius: 16px; padding: 8px 10px; }
      .p1-f3-art { width: 92px; height: 108px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 6px 16px rgba(245, 208, 118, 0.35)); }
      .p1-f3-days { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 12px; }
      .p1-f3-card { background: linear-gradient(180deg, rgba(66, 48, 28, 0.85), rgba(18, 20, 34, 0.94)); border: 1.5px solid rgba(245, 208, 118, 0.52); border-radius: 14px; padding: 8px 5px; text-align: center; }
      .p1-f3-daylbl { font-size: 11px; font-weight: 900; color: #fef3c7; padding-bottom: 5px; margin-bottom: 6px; border-bottom: 1px solid rgba(245, 208, 118, 0.28); }
      .p1-f3-rew { background: rgba(8, 11, 22, 0.72); border: 1px solid rgba(245, 208, 118, 0.3); border-radius: 9px; padding: 6px 4px; margin-bottom: 5px; }
      .p1-f3-rew:last-child { margin-bottom: 0; }
      .p1-f3-rew b { display: block; font-size: 10.5px; color: #f5d076; margin-top: 2px; }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 2. 注入精簡大廳與五大商業彈窗 DOM ==================== */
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
        <!-- 左側精簡為：1 輪播卡 ＋ 2×2 核心活動 -->
        <div class="p1-left-col">
          <div class="p1-banner-mini" id="p1MiniBanner" onclick="P1UI.clickMiniBanner()">
            <img id="p1MiniGachaImg" src="" alt="" />
            <div class="p1-bm-title" id="p1BmTitle">女武神十連</div>
            <div class="p1-bm-sub" id="p1BmSub">UR 龍帝召喚保底 UP</div>
            <div class="p1-bm-dots" id="p1BmDots"><i class="on"></i><i></i><i></i></div>
          </div>
          <div class="p1-act-grid">
            <button class="p1-act-item" onclick="P1UI.openSign('sign')">
              <div class="p1-act-orb gold">🎁<span class="red-dot" id="p1DotSign"></span></div>
              <span class="p1-act-lbl">簽到活躍</span>
              <span class="p1-act-cd">七日豪禮</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openWheel()">
              <div class="p1-act-orb teal">🎰<span class="red-dot" id="p1DotWheel"></span></div>
              <span class="p1-act-lbl">神域饋贈</span>
              <span class="p1-act-cd" id="p1CdWheel">免費抽獎</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openLaunch()">
              <div class="p1-act-orb blue">🎉</div>
              <span class="p1-act-lbl">開服慶典</span>
              <span class="p1-act-cd" id="p1CdLaunch">12d22h</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openFirst3()">
              <div class="p1-act-orb pink">👑</div>
              <span class="p1-act-lbl">首儲豪禮</span>
              <span class="p1-act-cd">登入三日</span>
            </button>
          </div>
        </div>

        <!-- 右側精簡 5 鈕（story-engine.js 會自動在互動上方插入 📖 劇情） -->
        <div class="p1-right-col">
          <button class="p1-rbtn" onclick="P1UI.openShop('recharge')"><span class="ri">💎</span><span class="rl">儲值</span><span class="red-dot" id="p1DotShop"></span></button>
          <button class="p1-rbtn" onclick="P1UI.openShop('pass')"><span class="ri">🎫</span><span class="rl">月卡</span><span class="red-dot" id="p1DotFund"></span></button>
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
          <button class="p1-nav-tab" onclick="openModal('rankModal')"><span class="ni">🏆</span><span>排行</span></button>
          <button class="p1-nav-tab" onclick="openModal('gachaModal')"><span class="ni">✨</span><span>召喚</span></button>
        </div>
        <button class="p1-battle-cta" onclick="P1UI.enterBattle()">
          <div class="p1-cta-orb">⚔️</div>
          <div class="p1-cta-txt">
            <div class="p1-cta-main">進入戰場</div>
            <div class="p1-cta-sub" id="p1StageProgress">進度：1-1｜🔮0</div>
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
      <!-- A. 簽到福利 ＋ 每日活躍 整合彈窗 -->
      <div class="modal p1-modal" id="p1SignModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-sign-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <img class="p1-sign-bg-hero" id="p1SignHeroImg" src="" alt="" />
          <div style="position:relative;z-index:3;text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title">✦ 簽到與每日活躍 ✦</div>
          </div>
          <div class="p1-seg-tabs" style="position:relative;z-index:3;">
            <button class="p1-seg-btn active" id="p1TabSign" onclick="P1UI.switchSignTab('sign')">🎁 七日簽到</button>
            <button class="p1-seg-btn" id="p1TabAct" onclick="P1UI.switchSignTab('active')">🔥 每日活躍寶箱</button>
          </div>
          <div class="p1-scroll" id="p1SignBody" style="position:relative;z-index:3;"></div>
        </div>
      </div>

      <!-- B. 全屏女武神鑑賞室 (取代舊 heroModal) -->
      <div class="modal p1-modal" id="p1HeroModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-hero-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;padding-right:34px;">
            <span class="p1-gold-title" style="font-size:17px;">👑 女武神殿堂</span>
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

      <!-- C. 神域饋贈・橫向輪盤與任務 -->
      <div class="modal p1-modal" id="p1WheelModal" onclick="if(event.target===this)P1UI.closeWheel()">
        <div class="p1-panel p1-wheel-panel">
          <button class="p1-x" onclick="P1UI.closeWheel()">✕</button>
          <div style="text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title" style="font-size:21px;">🎰 神域饋贈・秘寶輪盤</div>
            <div style="font-size:11px;color:#bae6fd;margin-top:2px;">完成神域任務免費拿代幣｜持有：<b style="color:#fef08a;" id="p1WheelCoins">🪙 0</b></div>
          </div>
          <div class="p1-seg-tabs">
            <button class="p1-seg-btn active" id="p1WTabSpin" onclick="P1UI.switchWheelTab('spin')">🎰 神域贈禮</button>
            <button class="p1-seg-btn" id="p1WTabTask" onclick="P1UI.switchWheelTab('task')">📋 神域任務領幣</button>
          </div>
          <div class="p1-scroll" id="p1WheelBody"></div>
        </div>
      </div>

      <!-- D. 開服慶典 6 宮格活動總覽牆 -->
      <div class="modal p1-modal" id="p1LaunchModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-hub-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;">
            <div class="p1-gold-title" style="font-size:22px;">🎉 開服慶典活動總覽</div>
            <div style="font-size:10.5px;color:#bae6fd;margin-top:2px;" id="p1LaunchCd">活動剩餘時間：12d22h</div>
          </div>
          <div class="p1-hub-grid" id="p1HubGrid"></div>
        </div>
      </div>

      <!-- E. 商業儲值＆月卡＆成長基金殿堂 (取代舊 shopModal) -->
      <div class="modal p1-modal" id="p1ShopModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-shop-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div style="text-align:center;margin-bottom:8px;">
            <div class="p1-gold-title" style="font-size:19px;">💎 尊榮儲值 ＆ 特權殿堂</div>
          </div>
          <div class="p1-seg-tabs">
            <button class="p1-seg-btn active" id="p1ShTabRech" onclick="P1UI.switchShopTab('recharge')">💎 鑽石儲值</button>
            <button class="p1-seg-btn" id="p1ShTabPass" onclick="P1UI.switchShopTab('pass')">🎫 月卡基金</button>
            <button class="p1-seg-btn" id="p1ShTabDaily" onclick="P1UI.switchShopTab('daily')">🎁 每日時裝</button>
            <button class="p1-seg-btn" id="p1ShTabCode" onclick="P1UI.switchShopTab('code')">🔑 序號</button>
          </div>
          <div class="p1-scroll" id="p1ShopBody"></div>
        </div>
      </div>

      <!-- F. 首儲三日豪禮 -->
      <div class="modal p1-modal" id="p1First3Modal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-f3-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div class="p1-f3-hero-row">
            <img class="p1-f3-art" id="p1F3HeroImg" src="" alt="" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:11px;font-weight:900;color:#fde68a;">✨ 尊榮啟航限定</div>
              <div style="font-size:18px;font-weight:900;color:#fffbeb;line-height:1.25;margin-top:2px;">登入三日！<br><span style="color:#f5d076;">領價值鑽石 13888 豪禮</span></div>
              <div style="font-size:10px;color:#f9a8d4;font-weight:800;margin-top:5px;">首儲鑽石雙倍・立即解鎖成長基金尊榮線</div>
            </div>
          </div>
          <div class="p1-f3-days" id="p1F3Days"></div>
          <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:7px;">
            <button class="p1-gold-cta" id="p1F3BuyBtn" style="padding:10px 8px;font-size:13px;" onclick="P1UI.buyFirstPack()">NT$ 99 立即解鎖</button>
            <button class="up-btn blue" style="border-radius:99px;font-size:11.5px;min-width:0;" onclick="P1UI.openShop('code')">🔑 序號兌換</button>
          </div>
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

  /* ==================== 3. 大廳同步、輪播與舊彈窗接管 ==================== */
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
    const d = G.data;
    const st = typeof calcDerived === 'function' ? calcDerived() : { cp: 0, vipLv: 0 };
    const inf = typeof isInf === 'function' && isInf();
    const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
    const setDot = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('show', !!on); };

    set('p1LvNum', typeof fmt === 'function' ? fmt(d.lv) : d.lv);
    set('p1Srv', d.serverId || 'S1');
    set('p1Name', d.name || '指揮官');
    set('p1Cp', typeof fmt === 'function' ? fmt(st.cp) : st.cp);
    set('p1Dia', inf ? '∞' : (typeof fmt === 'function' ? fmt(d.diamonds) : d.diamonds));

    const vipEl = document.getElementById('p1Vip');
    if (vipEl) { vipEl.style.display = st.vipLv > 0 ? 'inline-block' : 'none'; vipEl.textContent = 'V' + st.vipLv; }

    const ticker = document.getElementById('tickerText');
    if (ticker && ticker.textContent) set('p1ChatPreview', ticker.textContent);

    const chestTxt = inf ? '∞' : (typeof fmt === 'function' ? fmt(d.chests) : d.chests);
    set('p1StageProgress', `進度：${d.stage}-${d.wave}｜🔮${chestTxt}`);

    const rem = Math.max(0, P1.eventEndTs - Date.now());
    set('p1CdLaunch', fmtCountdown(rem));
    set('p1LaunchCd', `活動剩餘時間：${fmtCountdown(rem)}`);
    const ws = getWheelState();
    set('p1CdWheel', ws.coins > 0 ? `🪙${ws.coins} 可抽` : '任務領幣');

    const hid = d.activeHero || 'H1';
    const heroUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(hid) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[hid]) || '');
    const heroImg = document.getElementById('p1LobbyHeroImg');
    if (heroImg && heroUrl && heroImg.getAttribute('data-url') !== heroUrl) {
      heroImg.setAttribute('data-url', heroUrl);
      heroImg.src = heroUrl;
      const isFullBleed = /^data:image\/jpeg/i.test(heroUrl) || /\.jpe?g(\?|$)/i.test(heroUrl);
      heroImg.classList.toggle('fullbleed', isFullBleed);
    }
    const gachaMini = document.getElementById('p1MiniGachaImg');
    const gUrl = (window.HERO_IMG_MAP && (HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9)) || '';
    if (gachaMini && gUrl && !gachaMini.getAttribute('src')) gachaMini.src = gUrl;

    const ownedCnt = Object.keys(d.heroes || {}).length;
    const codexReady = (typeof CODEX_MILESTONES !== 'undefined') && CODEX_MILESTONES.some(m => ownedCnt >= m.count && !(d.codexClaimed && d.codexClaimed[m.count]));
    setDot('p1DotSign', !d.dailySigned || (typeof hasClaimableDailyAct === 'function' && hasClaimableDailyAct()));
    setDot('p1DotWheel', hasWheelNotice());
    setDot('p1DotShop', hasFreeDailyPack());
    setDot('p1DotFund', hasFundNotice());
    setDot('p1DotPvp', inf || (d.pvpTickets || 0) > 0);
    setDot('p1DotGuild', !!(G.guild && (d.guildDonateDate !== d.dailyDate || (d.guildBossTries || 0) > 0)));
    setDot('p1DotHero', codexReady);
  }

  // 自動攔截原本簡陋彈窗，全面升級成旗艦版（戰場與大廳按鈕一律無縫切換）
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

  /* ==================== 4. 渲染：A. 簽到與每日活躍 ==================== */
  function renderSignBody() {
    const body = document.getElementById('p1SignBody');
    if (!body || !window.G || !G.data) return;
    const d = G.data;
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
            <span style="color:#7dd3fc;">🔥 今日活躍度進度</span>
            <span style="color:#f5d076;">${score} / 100</span>
          </div>
          <div class="act-bar-track"><div class="act-bar-fill" style="width:${score}%"></div></div>
          <div class="act-chests">
            ${chests.map(c => {
              const claimed = !!(d.dailyActClaimed && d.dailyActClaimed[c.pts]);
              const ready = score >= c.pts && !claimed;
              return `<button class="act-chest-btn ${claimed ? 'done' : (ready ? 'ready' : '')}" ${ready ? '' : 'disabled'} onclick="P1UI.claimActChest(${c.pts})">
                <div>${c.name}</div>
                <div style="font-size:9px;color:#7dd3fc;margin-top:2px;">${claimed ? '✅已領' : `💎${c.dia} 🔮${c.chests}`}</div>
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
        <div class="p1-day-ico"><span style="font-size:${isDay7 ? 19 : 16}px;line-height:1;">${isDay7 ? '👑' : '💎'}</span><span class="p1-day-dia">${r.dia}</span></div>
        <div class="p1-day-extra">🔮${r.chests} 💠${r.stones}</div>${stamp}
      </div>`;
    };
    const r1 = rewards.slice(0, 4).map((r, i) => makeCard(r, i, i % 2 === 1 ? 'stagger-up' : 'stagger-dn')).join('');
    const r2 = rewards.slice(4, 7).map((r, i) => makeCard(r, i + 4, i === 1 ? 'stagger-dn' : 'stagger-up')).join('');
    body.innerHTML = `
      <div style="text-align:center;font-size:11px;font-weight:800;color:#fde68a;margin-bottom:12px;">累計簽到 ${streak} 天・七日循環領海量鑽石與裝備箱！</div>
      <div class="p1-sign-row r4">${r1}</div>
      <div class="p1-sign-row r3">${r2}</div>
      <button class="p1-gold-cta" ${signed ? 'disabled' : ''} onclick="P1UI.claimSign()">${signed ? '✅ 今日簽到豪禮已領取（明日再來）' : `✨ 立即領取第 ${(streak % 7) + 1} 日豪禮`}</button>`;
  }

  /* ==================== 5. 渲染：B. 全屏女武神鑑賞室 ==================== */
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
    const star = Math.min(cap, (d.heroes && d.heroes[h.id]) || 0);
    const owned = star > 0;
    const isMain = d.activeHero === h.id;
    const subId = typeof resolveSubHero === 'function' ? resolveSubHero() : (d.subHero || '');
    const isSub = subId === h.id;
    const rMeta = getRarity(h.r);
    const skSet = getSkillSet(h.style);
    const visUrl = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(h.id) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[h.id]) || '');
    const eqAtkEff = Math.round(h.eqAtk * (1 + (Math.max(1, star) - 1) * 0.28));
    const ownAtkEff = Math.round(h.ownAtk * (1 + (Math.max(1, star) - 1) * 0.35));

    const artEl = document.getElementById('p1HgArt');
    if (artEl) {
      artEl.src = visUrl;
      artEl.classList.toggle('locked', !owned);
      const isFb = /^data:image\/jpeg/i.test(visUrl) || /\.jpe?g(\?|$)/i.test(visUrl);
      artEl.classList.toggle('fullbleed', isFb);
    }

    const roleTag = h.style === 'sword' ? '⚔️ 劍聖強攻' : (h.style === 'flame' ? '🔥 煉獄爆發' : '⚡ 雷影連擊');
    document.getElementById('p1HgTL').innerHTML = `
      <span class="p1-hg-rbadge" style="background:${rMeta.color}">${h.r}</span>
      <div class="p1-hg-name">${esc(h.name)}</div>
      <div class="p1-hg-tags">
        <span class="p1-hg-tag">${roleTag}</span>
        <span class="p1-hg-tag">${owned ? `★${fmtStar(star)}` : '🔒 未解鎖'}</span>
      </div>`;

    document.getElementById('p1HgTR').innerHTML = owned
      ? `<button class="p1-hg-pill" onclick="openInteractModal('${h.id}')">💖 互動／換裝</button>`
      : `<button class="p1-hg-pill" style="background:linear-gradient(135deg,#0284c7,#4338ca);" onclick="closeModals();openModal('gachaModal')">✨ 前往召喚</button>`;

    document.getElementById('p1HgInfo').innerHTML = `
      <div class="p1-hg-stats">
        <div class="p1-hg-stat"><span>出戰攻擊</span><b style="color:#fb923c">+${fmt(eqAtkEff)}%</b></div>
        <div class="p1-hg-stat"><span>持有全隊</span><b style="color:#34d399">+${fmt(ownAtkEff)}%</b></div>
        <div class="p1-hg-stat"><span>目前星級</span><b style="color:#f5d076">${owned ? '★' + fmtStar(star) : '-'}</b></div>
        <div class="p1-hg-stat"><span>羈絆等級</span><b style="color:#f472b6">L${Math.floor((typeof getHeroAffection === 'function' ? getHeroAffection(h.id) : 1) / 5) + 1}</b></div>
      </div>
      <div class="p1-hg-skills">
        ${(skSet.skills || []).map(sk => `
          <div class="p1-hg-sk" onclick="showToast('${sk.ico} ${sk.name}：${sk.mult ? `倍率 ${Math.round(sk.mult * 100)}%（CD ${sk.cd}s）` : `全隊狂暴增幅（CD ${sk.cd}s）`}')">
            <div>${sk.ico}</div><span>${sk.name.slice(0, 3)}</span>
          </div>`).join('')}
      </div>
      <div class="p1-hg-actions">
        ${owned
          ? `<button class="up-btn ${isMain ? 'green' : ''}" ${isMain ? 'disabled' : ''} onclick="P1UI.setHeroRole('${h.id}','main')">${isMain ? '✅ 目前主戰中' : '⚡ 設為主戰出擊'}</button>
             <button class="up-btn ${isSub ? 'purple' : 'blue'}" ${isSub || isMain ? 'disabled' : ''} onclick="P1UI.setHeroRole('${h.id}','sub')">${isSub ? '💖 目前援護中' : '💖 設為援護副手'}</button>`
          : `<button class="p1-gold-cta" style="grid-column:span 2;padding:8px;font-size:12px;" onclick="closeModals();openModal('gachaModal')">✨ 前往女武神召喚聖殿解鎖</button>`}
      </div>`;

    document.getElementById('p1HgStrip').innerHTML = heroes.slice().reverse().map(it => {
      const hasIt = (d.heroes && d.heroes[it.id] > 0);
      const rc = getRarity(it.r).color;
      const badge = d.activeHero === it.id ? '主' : (subId === it.id ? '援' : it.r);
      const thumb = typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(it.id) : ((window.HERO_IMG_MAP && HERO_IMG_MAP[it.id]) || '');
      return `<div class="p1-hg-av ${it.id === h.id ? 'active' : ''} ${hasIt ? '' : 'locked'}" style="border-color:${it.id === h.id ? '#fef08a' : rc};" onclick="P1UI.selectHeroView('${it.id}')">
        <img src="${thumb}" alt=""><div class="p1-hg-av-tag">${badge}</div>
      </div>`;
    }).join('');
  }

  /* ==================== 6. 渲染：C. 神域饋贈輪盤與任務 ==================== */
  function renderWheelBody() {
    const body = document.getElementById('p1WheelBody');
    if (!body) return;
    const ws = getWheelState();
    const cEl = document.getElementById('p1WheelCoins');
    if (cEl) cEl.textContent = `🪙 ${ws.coins}`;
    document.getElementById('p1WTabSpin').classList.toggle('active', P1.wheelTab === 'spin');
    document.getElementById('p1WTabTask').classList.toggle('active', P1.wheelTab === 'task');

    if (P1.wheelTab === 'task') {
      body.innerHTML = WHEEL_TASKS.map(t => {
        const prog = getWheelTaskProg(t), done = prog >= t.target, claimed = !!ws.claimed[t.id];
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

    body.innerHTML = `
      <div class="p1-wheel-reel">
        ${WHEEL_PRIZES.map((p, i) => `
          <div class="p1-w-cell ${i === P1.wheelIdx ? 'lit' : ''}" id="p1WCell_${i}" style="border-color:${getRarity(p.r).color}88;">
            <div style="font-size:8px;font-weight:900;color:${getRarity(p.r).color};">${p.r}</div>
            <div class="wi">${p.ico}</div>
            <div class="wn">${p.name}</div>
          </div>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:11px;color:#cbd5e1;">
        <span>✨ 每次消耗 🪙1 神域幣，必中以上大獎</span>
        <label style="display:flex;align-items:center;gap:4px;cursor:pointer;">
          <input type="checkbox" ${P1.wheelSkip ? 'checked' : ''} style="accent-color:#f5d076;" onchange="P1UI.setWheelSkip(this.checked)" />
          <span>跳過動畫</span>
        </label>
      </div>
      <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:7px;">
        <button class="p1-gold-cta" id="p1SpinBtn" ${P1.wheelSpinning || ws.coins <= 0 ? 'disabled' : ''} onclick="P1UI.spinWheel()">🎰 抽獎（🪙 1）</button>
        <button class="up-btn blue" style="border-radius:99px;font-size:11.5px;" onclick="P1UI.switchWheelTab('task')">📋 任務拿幣</button>
      </div>`;
  }

  /* ==================== 7. 渲染：D. 開服慶典 6 宮格活動牆 ==================== */
  function renderHubModal() {
    const rem = fmtCountdown(Math.max(0, P1.eventEndTs - Date.now()));
    const box = document.getElementById('p1HubGrid');
    if (!box) return;
    box.innerHTML = `
      <div class="p1-hub-card wide" style="background:linear-gradient(120deg,#0f766e,#1d4ed8 58%,#4c1d95);" onclick="P1UI.openWheel()">
        <span class="p1-hub-bg-ico">🎰</span>
        <div class="p1-hub-t">✨ 神域饋贈・秘寶輪盤</div>
        <div class="p1-hub-s">完成推關與開箱任務領代幣，最高直抽 💎1,200 鑽！</div>
        <div class="p1-hub-cd">活動剩餘 ${rem}</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#92400e,#7c2d12);" onclick="P1UI.openSign('sign')">
        <span class="p1-hub-bg-ico">🎁</span>
        <div class="p1-hub-t">七日簽到福利</div>
        <div class="p1-hub-s">連續登入領海量鑽箱</div>
        <div class="p1-hub-cd">每日必領</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#9f1239,#581c87);" onclick="P1UI.openShop('pass')">
        <span class="p1-hub-bg-ico">🎫</span>
        <div class="p1-hub-t">成長基金 5500%</div>
        <div class="p1-hub-s">等級達標免費＋尊榮領</div>
        <div class="p1-hub-cd">永久返利</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#1e3a8a,#312e81);" onclick="closeModals();openModal('rankModal')">
        <span class="p1-hub-bg-ico">🏆</span>
        <div class="p1-hub-t">開服戰力衝榜</div>
        <div class="p1-hub-s">四大榮耀榜爭奪名次</div>
        <div class="p1-hub-cd">跨服競技</div>
      </div>
      <div class="p1-hub-card" style="background:linear-gradient(135deg,#065f46,#0f172a);" onclick="closeModals();openModal('dungeonModal')">
        <span class="p1-hub-bg-ico">🏰</span>
        <div class="p1-hub-t">限時資源副本</div>
        <div class="p1-hub-s">金幣／鑽石／秘寶狂潮</div>
        <div class="p1-hub-cd">每日補滿票</div>
      </div>`;
  }

  /* ==================== 8. 渲染：E. 商業儲值＆月卡＆成長基金殿堂 ==================== */
  function renderShopBody() {
    const body = document.getElementById('p1ShopBody');
    if (!body || !window.G || !G.data) return;
    const d = G.data;
    const exp = Number(d.vipExp) || 0;
    const lv = typeof getVipLevel === 'function' ? getVipLevel(exp) : 0;
    const tiers = typeof VIP_TIERS !== 'undefined' ? VIP_TIERS : [{ lv: 0, need: 0, desc: '' }];
    const curT = tiers[lv] || tiers[0], nextT = tiers[lv + 1];
    const pct = nextT ? Math.min(100, Math.round(((exp - curT.need) / (nextT.need - curT.need)) * 100)) : 100;

    ['recharge', 'pass', 'daily', 'code'].forEach(k => {
      const id = k === 'recharge' ? 'p1ShTabRech' : (k === 'pass' ? 'p1ShTabPass' : (k === 'daily' ? 'p1ShTabDaily' : 'p1ShTabCode'));
      const btn = document.getElementById(id);
      if (btn) btn.classList.toggle('active', P1.shopTab === k);
    });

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
      const fb = d.firstBuy || {};
      const methods = (G.config && G.config.payMethods) || ['LINE Pay', '銀行轉帳'];
      body.innerHTML = vipCard + `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
          <span style="font-size:11px;font-weight:800;color:#f5d076;">🔥 精選儲值方案（點擊複製訂單）</span>
          <select class="f-input" id="p1PaySel" style="width:auto;padding:3px 7px;font-size:10.5px;">${methods.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}</select>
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

    if (P1.shopTab === 'pass') {
      const fs = getFundState();
      const myLv = Number(d.lv) || 1;
      const vipOn = lv >= 1;
      body.innerHTML = `
        <div class="p1-mcard-grid">
          <div class="p1-mcard">
            <div>
              <div style="font-size:13.5px;font-weight:900;color:#bae6fd;">🌙 超值月卡</div>
              <div style="font-size:9.5px;color:#93c5fd;margin:2px 0 6px;">立即 💎1,500 ＋ 每日領取</div>
              <ul><li>每日免費副本門票 +1</li><li>全隊金幣收益 +15%</li><li>解鎖 VIP1 尊榮標記</li></ul>
            </div>
            <button class="up-btn blue" style="width:100%;min-width:0;" onclick="P1UI.copyCustomOrder('超值月卡 (30日)', 150)">NT$ 150 開通</button>
          </div>
          <div class="p1-mcard gold">
            <div>
              <div style="font-size:13.5px;font-weight:900;color:#fef08a;">👑 至尊月卡</div>
              <div style="font-size:9.5px;color:#fda4af;margin:2px 0 6px;">立即 💎5,500 ＋ 每日領取</div>
              <ul><li>每日競技與副本票全面加碼</li><li>全隊攻擊 +30% 光環</li><li>尊榮 VIP2 特權與專屬福利</li></ul>
            </div>
            <button class="up-btn" style="width:100%;min-width:0;" onclick="P1UI.copyCustomOrder('至尊月卡 (30日)', 290)">NT$ 290 開通</button>
          </div>
        </div>
        <div class="vip-card" style="border-color:#f5d076;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="color:#fef08a;font-size:13px;">📈 成長基金・5500% 返利</b>
            <span style="font-size:10px;color:${vipOn ? '#6ee7b7' : '#fda4af'};font-weight:800;">${vipOn ? '✅ 尊榮線已解鎖' : '🔒 任一首儲(VIP1)解鎖右欄'}</span>
          </div>
          <div style="font-size:10px;color:#cbd5e1;margin-top:3px;">目前等級：<b>Lv.${fmt(myLv)}</b>｜左欄全體免費領、右欄首儲尊榮加碼全領！</div>
        </div>
        ${GROWTH_FUND_TIERS.map(t => {
          const reach = myLv >= t.lv;
          const fDone = !!fs.free[t.lv], vDone = !!fs.vip[t.lv];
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

    if (P1.shopTab === 'daily') {
      const freeAvail = hasFreeDailyPack();
      const skins = getSkins();
      body.innerHTML = `
        <div class="up-row" style="border-color:${freeAvail ? '#34d399' : 'rgba(148,163,184,0.22)'};background:linear-gradient(135deg,rgba(6,78,59,0.45),rgba(14,20,36,0.92));">
          <div>
            <div style="font-size:13px;font-weight:900;color:#6ee7b7;">🎁 每日免費補給包</div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;">每日 0 元領取：💎 +100 鑽石 ＋ 🔮 +15 裝備箱</div>
          </div>
          <button class="up-btn green" ${freeAvail ? '' : 'disabled'} onclick="P1UI.claimDailyFree()">${freeAvail ? '免費領取' : '✅已領'}</button>
        </div>
        <div style="font-size:11.5px;font-weight:900;color:#f9a8d4;margin:10px 0 6px;">👗 緋紅龍女帝・限定換裝時裝</div>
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

    // 序號兌換分頁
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

  function renderFirst3Modal() {
    if (!window.G || !G.data) return;
    const pk = (G.config && G.config.shopPacks && G.config.shopPacks[0]) || { price: 99, dia: 1500, chests: 100, stones: 15 };
    const img = document.getElementById('p1F3HeroImg');
    if (img && window.HERO_IMG_MAP) img.src = HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9 || '';
    const days = [
      { d: '第 1 天', r1: ['💎', `鑽石 ×${pk.dia * 2}`], r2: ['👑', 'VIP1 攻+15%'] },
      { d: '第 2 天', r1: ['🔮', `裝備箱 ×${pk.chests}`], r2: ['💠', `覺醒石 ×${pk.stones}`] },
      { d: '第 3 天', r1: ['📈', '解鎖成長基金'], r2: ['🎁', '最高2萬鑽返利'] }
    ];
    document.getElementById('p1F3Days').innerHTML = days.map(item => `
      <div class="p1-f3-card">
        <div class="p1-f3-daylbl">${item.d}</div>
        <div class="p1-f3-rew"><span style="font-size:20px;">${item.r1[0]}</span><b>${item.r1[1]}</b></div>
        <div class="p1-f3-rew"><span style="font-size:18px;">${item.r2[0]}</span><b>${item.r2[1]}</b></div>
      </div>`).join('');
    const bought = (Number(G.data.vipExp) || 0) >= (pk.price || 99);
    document.getElementById('p1F3BuyBtn').textContent = bought ? '✅ 已解鎖首儲（前往領成長基金）' : `NT$ ${pk.price} 立即解鎖豪禮`;
  }

  /* ==================== 9. 對外控制 API ==================== */
  window.P1UI = {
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

    // A. 簽到與活躍
    openSign(tab = 'sign') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      P1.signTab = tab;
      renderSignBody();
      const m = document.getElementById('p1SignModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchSignTab(tab) { P1.signTab = tab; renderSignBody(); },
    claimSign() {
      if (!window.G || !G.data || G.data.dailySigned) return;
      if (typeof claimDailySign === 'function') claimDailySign();
      renderSignBody(); syncLobbyHUD();
      if (typeof showToast === 'function') showToast('🎉 簽到成功！豪禮已發放至背包！');
    },
    claimActChest(pts) {
      if (typeof claimDailyActChest === 'function') claimDailyActChest(pts);
      renderSignBody(); syncLobbyHUD();
    },

    // B. 女武神鑑賞室
    openHeroGallery(hid) {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      P1.heroTab = 'gallery';
      P1.heroViewId = hid || (window.G && G.data && G.data.activeHero) || 'H10';
      renderHeroGallery();
      const m = document.getElementById('p1HeroModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchHeroTab(tab) { P1.heroTab = tab; renderHeroGallery(); },
    selectHeroView(hid) {
      P1.heroViewId = hid;
      if (typeof playSfx === 'function') playSfx('flip');
      renderHeroGallery();
    },
    setHeroRole(hid, role) {
      if (role === 'main' && typeof switchHero === 'function') switchHero(hid);
      if (role === 'sub' && typeof setSubHero === 'function') setSubHero(hid);
      renderHeroGallery(); syncLobbyHUD();
    },
    claimCodex(cnt) {
      if (typeof claimCodex === 'function') claimCodex(cnt);
      renderHeroGallery(); syncLobbyHUD();
    },

    // C. 神域饋贈輪盤
    openWheel(tab = 'spin') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      P1.wheelTab = tab;
      renderWheelBody();
      const m = document.getElementById('p1WheelModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    closeWheel() {
      if (P1.wheelSpinning) return;
      if (typeof closeModals === 'function') closeModals();
    },
    switchWheelTab(tab) {
      if (P1.wheelSpinning) return;
      P1.wheelTab = tab; renderWheelBody();
    },
    setWheelSkip(v) { P1.wheelSkip = !!v; },
    claimWheelTask(taskId) {
      const t = WHEEL_TASKS.find(x => x.id === taskId);
      const ws = getWheelState();
      if (!t || ws.claimed[taskId] || getWheelTaskProg(t) < t.target) return;
      ws.claimed[taskId] = true;
      ws.coins += t.coins;
      saveWheelState(ws);
      if (typeof playSfx === 'function') playSfx('equip');
      if (typeof showToast === 'function') showToast(`🪙 領取神域幣 ×${t.coins}！`);
      renderWheelBody(); syncLobbyHUD();
    },
    spinWheel() {
      if (P1.wheelSpinning || !window.G || !G.data) return;
      const ws = getWheelState();
      if (ws.coins <= 0) { if (typeof showToast === 'function') showToast('🪙 神域幣不足，請先到任務頁免費領取！'); return; }
      if (typeof initAudio === 'function') initAudio();
      ws.coins -= 1; saveWheelState(ws);

      const totW = WHEEL_PRIZES.reduce((s, p) => s + p.w, 0);
      let roll = Math.random() * totW, winIdx = 0;
      for (let i = 0; i < WHEEL_PRIZES.length; i++) { roll -= WHEEL_PRIZES[i].w; if (roll <= 0) { winIdx = i; break; } }

      const award = () => {
        P1.wheelSpinning = false;
        P1.wheelIdx = winIdx;
        const p = WHEEL_PRIZES[winIdx];
        if (p.type === 'dia') G.data.diamonds += p.val;
        else if (p.type === 'chests') G.data.chests += p.val;
        else if (p.type === 'stones') G.data.awakeningStones = (G.data.awakeningStones || 0) + p.val;
        else if (p.type === 'gold') G.data.gold += p.val;
        G.dirty = true;
        if (typeof playSfx === 'function') playSfx(p.r === 'UR' || p.r === 'SSR' ? 'legend' : 'lvup');
        if (typeof renderAllUI === 'function') renderAllUI(false);
        if (typeof syncCloud === 'function') syncCloud(false);
        if (typeof showToast === 'function') showToast(`🎉 恭喜獲得【${p.ico} ${p.name}】！`);
        renderWheelBody(); syncLobbyHUD();
      };

      if (P1.wheelSkip) { award(); return; }

      P1.wheelSpinning = true;
      const btn = document.getElementById('p1SpinBtn'); if (btn) btn.disabled = true;
      const totalSteps = 24 + ((winIdx - P1.wheelIdx + 8) % 8);
      let step = 0;
      const tick = () => {
        const prev = document.getElementById('p1WCell_' + P1.wheelIdx); if (prev) prev.classList.remove('lit');
        P1.wheelIdx = (P1.wheelIdx + 1) % WHEEL_PRIZES.length;
        const cur = document.getElementById('p1WCell_' + P1.wheelIdx); if (cur) cur.classList.add('lit');
        if (typeof playSfx === 'function') playSfx('flip', 0.9 + (step / totalSteps) * 0.35);
        step++;
        if (step >= totalSteps) { setTimeout(award, 240); return; }
        const remain = totalSteps - step;
        const delay = remain > 10 ? 60 : (remain > 4 ? 120 : 210);
        P1.wheelTimer = setTimeout(tick, delay);
      };
      tick();
    },

    // D. 開服慶典活動牆
    openLaunch() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderHubModal();
      const m = document.getElementById('p1LaunchModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },

    // E. 商業儲值＆月卡＆成長基金殿堂
    openShop(tab = 'recharge') {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      P1.shopTab = tab;
      renderShopBody();
      const m = document.getElementById('p1ShopModal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    switchShopTab(tab) { P1.shopTab = tab; renderShopBody(); },
    copyPack(idx) {
      const sel = document.getElementById('p1PaySel'), origSel = document.getElementById('payMethodSel');
      if (sel && origSel) origSel.value = sel.value;
      if (typeof copyShopOrder === 'function') copyShopOrder(idx);
    },
    copyCustomOrder(title, price) {
      const uid = getUidKey();
      const txt = `【緋紅女武神 儲值訂單】\n方案：${title} (NT$ ${price})\n區服：[${(G.data && G.data.serverId) || 'S1'}]\n玩家暱稱：${(G.data && G.data.name) || ''}\n帳號尾碼：${uid.slice(-6)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => {
          if (typeof playSfx === 'function') playSfx('equip');
          if (typeof showToast === 'function') showToast(`✅ 已複製【${title}】訂單！請傳至 LINE 給管理員`);
        }).catch(() => prompt('請複製訂單傳給管理員：', txt));
      } else prompt('請複製訂單傳給管理員：', txt);
    },
    claimFund(lv, isVip) {
      if (!window.G || !G.data) return;
      const tier = GROWTH_FUND_TIERS.find(t => t.lv === lv);
      if (!tier || (Number(G.data.lv) || 1) < lv) return;
      const vipOn = (typeof getVipLevel === 'function' ? getVipLevel(G.data.vipExp) : 0) >= 1;
      if (isVip && !vipOn) {
        if (typeof showToast === 'function') showToast('🔒 達成任意首儲（VIP1）立即解鎖全部成長基金尊榮大獎！');
        this.openFirst3();
        return;
      }
      const fs = getFundState();
      if (isVip ? fs.vip[lv] : fs.free[lv]) return;
      if (isVip) {
        fs.vip[lv] = true;
        G.data.diamonds += tier.vipDia; G.data.chests += tier.vipChests;
        if (typeof showToast === 'function') showToast(`👑 領取 Lv.${lv} 尊榮基金：💎+${tier.vipDia}｜🔮+${tier.vipChests}箱！`);
      } else {
        fs.free[lv] = true;
        G.data.diamonds += tier.freeDia;
        if (typeof showToast === 'function') showToast(`🎁 領取 Lv.${lv} 免費基金：💎+${tier.freeDia}！`);
      }
      saveFundState(fs); G.dirty = true;
      if (typeof playSfx === 'function') playSfx('lvup');
      if (typeof renderAllUI === 'function') renderAllUI(false);
      if (typeof syncCloud === 'function') syncCloud(false);
      renderShopBody(); syncLobbyHUD();
    },
    claimDailyFree() {
      if (!window.G || !G.data || !hasFreeDailyPack()) return;
      lsSet('daily_free_date', getTodayStr());
      G.data.diamonds += 100; G.data.chests += 15; G.dirty = true;
      if (typeof playSfx === 'function') playSfx('equip');
      if (typeof renderAllUI === 'function') renderAllUI(false);
      if (typeof syncCloud === 'function') syncCloud(false);
      if (typeof showToast === 'function') showToast('🎁 領取今日免費補給：💎+100｜🔮+15箱！');
      renderShopBody(); syncLobbyHUD();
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
    },

    // F. 首儲三日
    openFirst3() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderFirst3Modal();
      const m = document.getElementById('p1First3Modal');
      if (m) { m.classList.add('open'); if (window.G) G.modalOpen = true; }
    },
    buyFirstPack() {
      const pk = (G.config && G.config.shopPacks && G.config.shopPacks[0]) || { price: 99 };
      if ((Number(G.data && G.data.vipExp) || 0) >= (pk.price || 99)) { this.openShop('pass'); return; }
      if (typeof copyShopOrder === 'function') copyShopOrder(0);
    }
  };

  /* ==================== 10. 啟動掛載 ==================== */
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
        syncLobbyHUD();
        P1.syncTimer = setInterval(syncLobbyHUD, 600);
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