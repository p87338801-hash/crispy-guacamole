/* ============================================================================
 * ⚔️ 緋紅女武神 RPG — Phase 1 商業級大廳與活動視覺模組 (ui-phase1.js)
 * 獨立掛載、不改動原本戰鬥/互動/抽卡/公會/GM 核心邏輯，移除引入行即可還原
 * ============================================================================ */
(function () {
  if (window.__P1_LOBBY_LOADED__) return;
  window.__P1_LOBBY_LOADED__ = true;

  const P1 = {
    inLobby: true,
    lobbyBgUrl: '',
    eventEndTs: 0,
    syncTimer: null,
    bubbleTimer: null,
    initDone: false
  };

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getEventEndTs() {
    const key = 'valk_p1_evt_end_v1';
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved && saved > Date.now() + 3600 * 1000) return saved;
      const end = Date.now() + (12 * 86400 + 22 * 3600) * 1000;
      localStorage.setItem(key, String(end));
      return end;
    } catch (e) {
      return Date.now() + (12 * 86400 + 22 * 3600) * 1000;
    }
  }

  function fmtCountdown(ms) {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d}d${String(h).padStart(2, '0')}h`;
    return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}m`;
  }

  /* ==================== 1. 注入專屬商業二遊 CSS ==================== */
  function injectStyles() {
    if (document.getElementById('p1-phase1-style')) return;
    const style = document.createElement('style');
    style.id = 'p1-phase1-style';
    style.textContent = `
      /* --- 沉浸式女武神大廳 (覆蓋於 .app 內部，低於所有彈窗與 Toast) --- */
      #p1Lobby {
        position: absolute; inset: 0; z-index: 60;
        display: flex; flex-direction: column; justify-content: space-between;
        background: #060914; overflow: hidden;
        opacity: 1; transition: opacity 0.24s ease, transform 0.24s ease;
      }
      #p1Lobby.hidden {
        opacity: 0; pointer-events: none; transform: scale(1.03);
      }

      .p1-bg {
        position: absolute; inset: -12px; z-index: 0;
        background-size: cover; background-position: center 35%;
        filter: brightness(0.62) saturate(1.18) blur(2px);
        transform: scale(1.06);
        transition: background-image 0.4s ease;
      }
      .p1-bg-overlay {
        position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background:
          radial-gradient(circle at 50% 34%, rgba(168, 85, 247, 0.22) 0%, rgba(10, 14, 28, 0.35) 55%, rgba(5, 7, 15, 0.92) 100%),
          linear-gradient(180deg, rgba(5, 8, 18, 0.82) 0%, rgba(5, 8, 18, 0.05) 26%, rgba(5, 8, 18, 0.08) 68%, rgba(5, 8, 18, 0.95) 100%);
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
      @keyframes p1AuraBreath {
        0%, 100% { transform: scale(0.94); opacity: 0.65; }
        50% { transform: scale(1.1); opacity: 1; }
      }
      .p1-hero-img {
        position: relative; z-index: 2;
        height: 76%; max-height: 540px; max-width: 96%;
        object-fit: contain; object-position: center bottom;
        filter: drop-shadow(0 16px 32px rgba(0, 0, 0, 0.78));
        transform-origin: center bottom;
        animation: p1HeroFloat 3.8s ease-in-out infinite;
        transition: transform 0.2s ease, opacity 0.25s ease;
      }
      .p1-hero-img.fullbleed {
        width: 100%; height: 100%; max-height: none; max-width: none;
        object-fit: cover; object-position: center 18%;
        animation: none; filter: brightness(0.95);
      }
      .p1-hero-img.bounce {
        animation: none; transform: scale(1.04) translateY(-6px);
      }
      @keyframes p1HeroFloat {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-6px) scale(1.012); }
      }

      /* 頂部大廳 HUD */
      .p1-top {
        position: relative; z-index: 12;
        padding: calc(env(safe-area-inset-top, 6px) + 8px) 10px 6px;
        display: flex; flex-direction: column; gap: 6px;
      }
      .p1-top-row {
        display: flex; justify-content: space-between; align-items: center; gap: 6px;
      }
      .p1-prof {
        display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1;
        background: linear-gradient(90deg, rgba(12, 18, 34, 0.86), rgba(12, 18, 34, 0.32));
        border: 1px solid rgba(245, 208, 118, 0.32);
        border-radius: 14px; padding: 4px 9px 4px 5px;
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        cursor: pointer;
      }
      .p1-lv-badge {
        width: 38px; height: 38px; border-radius: 11px; flex-shrink: 0;
        background: linear-gradient(155deg, #2a3454, #0d1324);
        border: 1.5px solid #f5d076;
        box-shadow: 0 0 12px rgba(245, 208, 118, 0.25);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
      }
      .p1-lv-num { font-size: 13px; font-weight: 900; color: #fef3c7; line-height: 1; }
      .p1-lv-lbl { font-size: 7px; font-weight: 800; color: #f5d076; letter-spacing: 0.5px; margin-top: 2px; }
      .p1-prof-info { min-width: 0; flex: 1; }
      .p1-prof-line1 { display: flex; align-items: center; gap: 4px; }
      .p1-srv {
        background: rgba(37, 99, 235, 0.55); border: 1px solid rgba(147, 197, 253, 0.45);
        color: #dbeafe; font-size: 8.5px; font-weight: 800; padding: 0 4px; border-radius: 4px; flex-shrink: 0;
      }
      .p1-name {
        font-size: 12px; font-weight: 800; color: #f8fafc;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .p1-vip {
        background: linear-gradient(135deg, #be123c, #b45309); color: #fef3c7;
        font-size: 8px; font-weight: 900; padding: 0 4px; border-radius: 4px;
        border: 1px solid rgba(245, 208, 118, 0.65); flex-shrink: 0; display: none;
      }
      .p1-cp {
        font-size: 11px; font-weight: 900; color: #f5d076; margin-top: 1px;
        display: flex; align-items: center; gap: 4px; font-variant-numeric: tabular-nums;
      }

      .p1-res-grp { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .p1-res-pill {
        display: flex; align-items: center; gap: 3px;
        background: rgba(9, 13, 25, 0.86); border: 1px solid rgba(245, 208, 118, 0.28);
        border-radius: 99px; padding: 3px 7px; font-size: 10px; font-weight: 800;
        backdrop-filter: blur(8px); cursor: pointer; font-variant-numeric: tabular-nums;
      }
      .p1-plus {
        width: 15px; height: 15px; border-radius: 50%; margin-left: 2px;
        background: linear-gradient(135deg, #f5d076, #b8893a); color: #181207;
        display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 900;
      }
      .p1-icon-btn {
        width: 28px; height: 28px; border-radius: 9px;
        background: rgba(16, 23, 42, 0.88); border: 1px solid rgba(245, 208, 118, 0.3);
        color: #f8fafc; font-size: 12px; cursor: pointer;
        display: flex; align-items: center; justify-content: center; padding: 0;
      }
      .p1-icon-btn.gm {
        display: none; width: auto; padding: 0 7px; font-size: 9.5px; font-weight: 900;
        background: linear-gradient(135deg, #be123c, #881337); border-color: #f5d076; color: #fef3c7;
      }

      /* 迷你聊天跑馬條 */
      .p1-chat-strip {
        display: flex; align-items: center; gap: 6px; padding: 4px 10px;
        background: rgba(9, 13, 26, 0.68); border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 99px; backdrop-filter: blur(8px); cursor: pointer;
        font-size: 10px; color: #e2e8f0;
      }
      .p1-chat-tag { color: #34d399; font-weight: 800; flex-shrink: 0; }
      .p1-chat-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }

      /* 中段左右功能列 */
      .p1-mid {
        position: relative; z-index: 10; flex: 1;
        display: flex; justify-content: space-between; align-items: flex-start;
        padding: 4px 10px; pointer-events: none;
      }
      .p1-left-col {
        display: flex; flex-direction: column; gap: 8px; width: 118px; pointer-events: auto;
      }
      .p1-banner-mini {
        position: relative; height: 54px; border-radius: 12px; overflow: hidden; cursor: pointer;
        background: linear-gradient(125deg, #1d4ed8, #7e22ce 55%, #be185d);
        border: 1.5px solid rgba(245, 208, 118, 0.65);
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
        display: flex; flex-direction: column; justify-content: center; padding: 6px 8px;
      }
      .p1-banner-mini img {
        position: absolute; right: -6px; bottom: -8px; width: 58px; height: 58px;
        object-fit: contain; opacity: 0.92; pointer-events: none;
      }
      .p1-bm-title { position: relative; z-index: 2; font-size: 12px; font-weight: 900; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,0.7); }
      .p1-bm-sub { position: relative; z-index: 2; font-size: 8px; font-weight: 800; color: #fde68a; letter-spacing: 0.4px; margin-top: 1px; }

      .p1-act-grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px 6px;
      }
      .p1-act-item {
        position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px;
        background: none; border: none; padding: 0; cursor: pointer; color: #f8fafc;
      }
      .p1-act-orb {
        width: 44px; height: 44px; border-radius: 13px; position: relative;
        background: radial-gradient(circle at 30% 20%, rgba(45, 58, 96, 0.92), rgba(11, 16, 30, 0.94));
        border: 1.5px solid rgba(245, 208, 118, 0.52);
        box-shadow: 0 5px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.22);
        display: flex; align-items: center; justify-content: center; font-size: 20px;
        transition: transform 0.12s;
      }
      .p1-act-item:active .p1-act-orb { transform: scale(0.91); }
      .p1-act-orb.gold { background: radial-gradient(circle at 30% 20%, #92400e, #1f1407); border-color: #f5d076; }
      .p1-act-orb.pink { background: radial-gradient(circle at 30% 20%, #9d174d, #24091b); border-color: #f472b6; }
      .p1-act-orb.blue { background: radial-gradient(circle at 30% 20%, #1e40af, #0b1433); border-color: #60a5fa; }
      .p1-act-lbl {
        font-size: 9.5px; font-weight: 800; color: #fef3c7;
        text-shadow: 0 1px 4px #000, 0 0 6px #000; line-height: 1.1;
      }
      .p1-act-cd {
        font-size: 8px; font-weight: 800; color: #7dd3fc;
        background: rgba(6, 10, 22, 0.78); padding: 0 4px; border-radius: 4px;
      }

      .p1-right-col {
        display: flex; flex-direction: column; gap: 7px; align-items: flex-end; pointer-events: auto;
      }
      .p1-rbtn {
        width: 46px; height: 46px; border-radius: 13px; position: relative;
        background: linear-gradient(160deg, rgba(22, 30, 54, 0.84), rgba(9, 13, 25, 0.9));
        border: 1px solid rgba(245, 208, 118, 0.34);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        color: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center;
        cursor: pointer; padding: 0; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
      }
      .p1-rbtn:active { transform: scale(0.92); }
      .p1-rbtn .ri { font-size: 16px; line-height: 1; }
      .p1-rbtn .rl { font-size: 8.5px; font-weight: 800; color: #f5d076; margin-top: 2px; }
      .p1-rbtn.pink { border-color: rgba(244, 114, 182, 0.65); background: linear-gradient(160deg, rgba(131, 24, 67, 0.86), rgba(18, 14, 34, 0.92)); }

      /* 大廳語音氣泡 */
      .p1-hero-bubble {
        position: absolute; left: 16px; right: 16px; bottom: 86px; z-index: 11; pointer-events: none;
        background: rgba(10, 14, 28, 0.86); backdrop-filter: blur(10px);
        border: 1px solid rgba(245, 208, 118, 0.5); border-radius: 12px;
        padding: 7px 12px; font-size: 11.5px; font-weight: 700; color: #fef3c7; text-align: center;
        opacity: 0; transform: translateY(8px); transition: opacity 0.24s, transform 0.24s;
      }
      .p1-hero-bubble.show { opacity: 1; transform: translateY(0); }

      /* 底部大廳導覽 ＋ 右下進入戰場入口 */
      .p1-bottom {
        position: relative; z-index: 12;
        padding: 8px 10px calc(env(safe-area-inset-bottom, 8px) + 10px);
        display: flex; align-items: flex-end; justify-content: space-between; gap: 8px;
        background: linear-gradient(0deg, rgba(4, 6, 14, 0.96) 0%, rgba(4, 6, 14, 0.62) 68%, transparent 100%);
      }
      .p1-nav-left {
        display: flex; gap: 6px; flex: 1;
      }
      .p1-nav-tab {
        flex: 1; height: 48px; border-radius: 12px; position: relative;
        background: linear-gradient(180deg, rgba(24, 33, 58, 0.88), rgba(10, 14, 26, 0.94));
        border: 1px solid rgba(245, 208, 118, 0.28);
        color: #f1f5f9; font-size: 9.5px; font-weight: 800;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
        cursor: pointer; padding: 0;
      }
      .p1-nav-tab .ni { font-size: 16px; line-height: 1; }
      .p1-nav-tab:active { transform: scale(0.94); }

      .p1-battle-cta {
        position: relative; width: 142px; height: 58px; border-radius: 16px; flex-shrink: 0;
        background: linear-gradient(135deg, #b45309 0%, #e11d48 52%, #7e22ce 100%);
        border: 1.5px solid #f5d076;
        box-shadow: 0 6px 22px rgba(225, 29, 72, 0.45), inset 0 1px 0 rgba(255,255,255,0.35);
        color: #fff; cursor: pointer; padding: 0 10px;
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        animation: p1CtaPulse 2.4s ease-in-out infinite;
      }
      .p1-battle-cta:active { transform: scale(0.95); }
      @keyframes p1CtaPulse {
        0%, 100% { box-shadow: 0 6px 20px rgba(225, 29, 72, 0.42), 0 0 12px rgba(245, 208, 118, 0.35); }
        50% { box-shadow: 0 6px 26px rgba(225, 29, 72, 0.65), 0 0 22px rgba(245, 208, 118, 0.72); }
      }
      .p1-cta-orb {
        width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
        background: radial-gradient(circle at 35% 30%, #fef08a, #f59e0b 55%, #7c2d12);
        border: 1.5px solid #fffbeb;
        display: flex; align-items: center; justify-content: center; font-size: 18px;
        box-shadow: 0 0 12px rgba(253, 224, 71, 0.55);
      }
      .p1-cta-txt { text-align: left; min-width: 0; }
      .p1-cta-main { font-size: 13px; font-weight: 900; color: #fffbeb; line-height: 1.1; letter-spacing: 0.5px; }
      .p1-cta-sub { font-size: 9px; font-weight: 800; color: #fde68a; margin-top: 2px; white-space: nowrap; }

      /* 戰場畫面左下角「返回大廳」懸浮按鈕 */
      #p1BackLobbyBtn {
        position: absolute; left: 8px; bottom: 8px; z-index: 9;
        background: linear-gradient(135deg, rgba(20, 28, 52, 0.9), rgba(88, 28, 135, 0.88));
        border: 1px solid rgba(245, 208, 118, 0.65); color: #fef3c7;
        border-radius: 99px; padding: 4px 10px; font-size: 10px; font-weight: 900;
        display: flex; align-items: center; gap: 4px; cursor: pointer;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      }
      #p1BackLobbyBtn:active { transform: scale(0.93); }

      /* ==================== 活動彈窗共用底層 ==================== */
      .p1-modal {
        z-index: 105 !important; align-items: center !important; justify-content: center !important;
        padding: 12px !important; background: rgba(3, 6, 14, 0.86) !important;
        backdrop-filter: blur(10px) !important; -webkit-backdrop-filter: blur(10px) !important;
      }
      .p1-panel {
        position: relative; width: 100%; max-width: 430px; max-height: 90dvh;
        border-radius: 22px; overflow: hidden;
        border: 1.5px solid rgba(245, 208, 118, 0.62);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85), 0 0 28px rgba(245, 208, 118, 0.16);
        animation: p1PopIn 0.22s cubic-bezier(0.2, 0.9, 0.3, 1);
      }
      @keyframes p1PopIn { from { opacity: 0; transform: scale(0.94) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
      .p1-x {
        position: absolute; top: 10px; right: 10px; z-index: 20;
        width: 30px; height: 30px; border-radius: 50%;
        background: rgba(8, 12, 24, 0.78); border: 1px solid rgba(245, 208, 118, 0.5);
        color: #fef3c7; font-size: 14px; font-weight: 900; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
      }

      /* ==================== A. 七日錯落金卡簽到 ==================== */
      .p1-sign-panel {
        background: radial-gradient(circle at 50% 18%, #2c2046 0%, #11162a 55%, #070a14 100%);
        padding: 16px 12px 16px;
      }
      .p1-sign-bg-hero {
        position: absolute; top: -6px; left: 50%; transform: translateX(-50%);
        width: 260px; height: 260px; object-fit: contain; opacity: 0.34;
        pointer-events: none; filter: drop-shadow(0 0 24px rgba(245, 208, 118, 0.35));
      }
      .p1-sign-head { position: relative; z-index: 3; text-align: center; margin-bottom: 14px; }
      .p1-gold-title {
        font-size: 24px; font-weight: 900; letter-spacing: 3px;
        background: linear-gradient(180deg, #fffbeb 0%, #f5d076 52%, #b8893a 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.85));
      }
      .p1-sign-sub { font-size: 11px; font-weight: 800; color: #fde68a; margin-top: 3px; }

      .p1-sign-row {
        position: relative; z-index: 3; display: grid; gap: 7px; margin-bottom: 14px;
      }
      .p1-sign-row.r4 { grid-template-columns: repeat(4, 1fr); }
      .p1-sign-row.r3 { grid-template-columns: 1fr 1fr 1.28fr; margin-bottom: 16px; }

      .p1-day-card {
        position: relative; border-radius: 36px 36px 14px 14px;
        padding: 10px 4px 9px; text-align: center; cursor: pointer;
        background: linear-gradient(180deg, rgba(46, 36, 24, 0.92) 0%, rgba(16, 18, 30, 0.94) 60%, rgba(245, 208, 118, 0.16) 100%);
        border: 1.5px solid rgba(245, 208, 118, 0.45);
        box-shadow: 0 8px 18px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 251, 235, 0.25);
        transition: transform 0.16s, border-color 0.2s, box-shadow 0.2s;
      }
      /* 錯落波浪高度 */
      .p1-day-card.stagger-up { transform: translateY(-6px); }
      .p1-day-card.stagger-dn { transform: translateY(6px); }
      .p1-day-card.day7 {
        border-radius: 40px 40px 16px 16px;
        background: linear-gradient(180deg, rgba(136, 19, 55, 0.92) 0%, rgba(45, 16, 44, 0.95) 58%, rgba(245, 208, 118, 0.30) 100%);
        border-color: #f5d076;
      }
      .p1-day-card.ready {
        border-color: #fffbeb;
        box-shadow: 0 0 22px rgba(245, 208, 118, 0.65), inset 0 0 14px rgba(245, 208, 118, 0.35);
      }
      .p1-day-card.claimed { opacity: 0.55; filter: saturate(0.6); }
      .p1-day-num {
        width: 28px; height: 28px; margin: 0 auto 6px; border-radius: 50%;
        border: 1px solid rgba(245, 208, 118, 0.65);
        background: radial-gradient(circle, rgba(245, 208, 118, 0.25), rgba(10, 12, 22, 0.85));
        font-size: 14px; font-weight: 900; color: #fef3c7;
        display: flex; align-items: center; justify-content: center;
      }
      .p1-day-ico {
        width: 44px; height: 44px; margin: 0 auto 5px; border-radius: 10px;
        background: linear-gradient(145deg, rgba(245, 208, 118, 0.26), rgba(15, 23, 42, 0.9));
        border: 1px solid rgba(245, 208, 118, 0.5);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
      }
      .p1-day-card.day7 .p1-day-ico {
        width: 52px; height: 48px;
        background: linear-gradient(145deg, rgba(244, 63, 94, 0.5), rgba(180, 83, 9, 0.45));
      }
      .p1-day-dia { font-size: 10px; font-weight: 900; color: #7dd3fc; line-height: 1.1; }
      .p1-day-extra { font-size: 8.5px; font-weight: 700; color: #fde68a; margin-top: 2px; }
      .p1-day-stamp {
        margin-top: 4px; font-size: 8.5px; font-weight: 900; padding: 1px 5px;
        border-radius: 99px; display: inline-block;
      }
      .p1-day-stamp.ok { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.5); }
      .p1-day-stamp.now { background: linear-gradient(90deg, #f5d076, #f59e0b); color: #181207; }
      .p1-day-stamp.lock { color: #94a3b8; }

      .p1-gold-cta {
        position: relative; z-index: 3; width: 100%; padding: 11px 14px; border-radius: 99px;
        background: linear-gradient(180deg, #fef08a 0%, #f5d076 48%, #c6923a 100%);
        border: 1.5px solid #fffbeb; color: #2a1805;
        font-size: 14px; font-weight: 900; letter-spacing: 1px; cursor: pointer;
        box-shadow: 0 8px 24px rgba(245, 208, 118, 0.35);
      }
      .p1-gold-cta:disabled {
        background: rgba(30, 41, 59, 0.85); border-color: rgba(148, 163, 184, 0.35);
        color: #94a3b8; box-shadow: none; cursor: default;
      }

      /* ==================== B. 開服慶典大放送 ==================== */
      .p1-launch-panel {
        background: radial-gradient(circle at 50% 28%, #1e3a8a 0%, #172554 42%, #090e22 100%);
        border-color: rgba(125, 211, 252, 0.65);
        padding: 18px 14px 16px;
      }
      .p1-launch-title {
        text-align: center; font-size: 24px; font-weight: 900; letter-spacing: 2px;
        background: linear-gradient(180deg, #ffffff 0%, #bae6fd 55%, #60a5fa 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 0 14px rgba(56, 189, 248, 0.75));
      }
      .p1-launch-cd {
        text-align: center; font-size: 11px; font-weight: 800; color: #bae6fd; margin: 4px 0 10px;
      }
      .p1-launch-art {
        position: relative; height: 188px; margin-bottom: 12px;
        display: flex; align-items: flex-end; justify-content: center; overflow: hidden;
        border-radius: 14px;
        background: radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.28), rgba(7, 11, 24, 0.65));
        border: 1px solid rgba(147, 197, 253, 0.28);
      }
      .p1-launch-art img {
        position: absolute; bottom: 0; object-fit: contain;
        filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.8));
      }
      .p1-launch-orbs {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 13px;
      }
      .p1-orb-card {
        background: rgba(9, 15, 34, 0.78); border: 1px solid rgba(125, 211, 252, 0.45);
        border-radius: 14px; padding: 9px 6px; text-align: center;
        box-shadow: inset 0 0 16px rgba(56, 189, 248, 0.16);
      }
      .p1-orb-ico { font-size: 24px; line-height: 1.1; }
      .p1-orb-t { font-size: 11px; font-weight: 900; color: #fef3c7; margin-top: 3px; }
      .p1-orb-s { font-size: 9px; color: #93c5fd; margin-top: 1px; }

      /* ==================== C. 登入三日首儲豪禮 ==================== */
      .p1-f3-panel {
        background: linear-gradient(155deg, #2d2016 0%, #19172b 52%, #0c0e1c 100%);
        padding: 16px 13px 16px;
      }
      .p1-f3-hero-row {
        display: flex; align-items: center; gap: 10px; margin-bottom: 12px;
        background: radial-gradient(circle at 22% 50%, rgba(245, 208, 118, 0.22), rgba(10, 14, 28, 0.65));
        border: 1px solid rgba(245, 208, 118, 0.42); border-radius: 16px; padding: 8px 10px;
      }
      .p1-f3-art {
        width: 96px; height: 112px; object-fit: contain; flex-shrink: 0;
        filter: drop-shadow(0 6px 16px rgba(245, 208, 118, 0.35));
      }
      .p1-f3-days {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 13px;
      }
      .p1-f3-card {
        background: linear-gradient(180deg, rgba(66, 48, 28, 0.85), rgba(18, 20, 34, 0.94));
        border: 1.5px solid rgba(245, 208, 118, 0.52); border-radius: 14px;
        padding: 8px 5px; text-align: center;
      }
      .p1-f3-daylbl {
        font-size: 11px; font-weight: 900; color: #fef3c7;
        padding-bottom: 5px; margin-bottom: 6px;
        border-bottom: 1px solid rgba(245, 208, 118, 0.28);
      }
      .p1-f3-rew {
        background: rgba(8, 11, 22, 0.72); border: 1px solid rgba(245, 208, 118, 0.3);
        border-radius: 9px; padding: 6px 4px; margin-bottom: 5px;
      }
      .p1-f3-rew:last-child { margin-bottom: 0; }
      .p1-f3-rew b { display: block; font-size: 10.5px; color: #f5d076; margin-top: 2px; }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 2. 注入大廳與三個活動彈窗 DOM ==================== */
  function injectDOM() {
    const app = document.querySelector('.app');
    if (!app || document.getElementById('p1Lobby')) return;

    // 2.1 沉浸式大廳層
    const lobby = document.createElement('div');
    lobby.id = 'p1Lobby';
    lobby.innerHTML = `
      <div class="p1-bg" id="p1LobbyBg"></div>
      <div class="p1-bg-overlay"></div>

      <div class="p1-hero-stage" id="p1HeroStage">
        <div class="p1-hero-aura" id="p1HeroAura"></div>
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
            <div class="p1-res-pill" style="color:#67e8f9" onclick="openModal('shopModal')">
              💎 <span id="p1Dia">0</span><span class="p1-plus">+</span>
            </div>
            <button class="p1-icon-btn gm" id="p1GmBtn" onclick="openModal('gmModal')">👑GM</button>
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
          <div class="p1-banner-mini" onclick="openModal('gachaModal')">
            <img id="p1MiniGachaImg" src="" alt="" />
            <div class="p1-bm-title">女武神十連</div>
            <div class="p1-bm-sub">UR 召喚保底 UP</div>
          </div>
          <div class="p1-act-grid">
            <button class="p1-act-item" onclick="P1UI.openSign()">
              <div class="p1-act-orb gold">🎁<span class="red-dot" id="p1DotSign"></span></div>
              <span class="p1-act-lbl">簽到福利</span>
              <span class="p1-act-cd">七日豪禮</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openLaunch()">
              <div class="p1-act-orb blue">🎉</div>
              <span class="p1-act-lbl">新服慶典</span>
              <span class="p1-act-cd" id="p1CdLaunch">12d22h</span>
            </button>
            <button class="p1-act-item" onclick="P1UI.openFirst3()">
              <div class="p1-act-orb pink">👑</div>
              <span class="p1-act-lbl">首儲豪禮</span>
              <span class="p1-act-cd">登入三日</span>
            </button>
            <button class="p1-act-item" onclick="openModal('dailyModal')">
              <div class="p1-act-orb">📅<span class="red-dot" id="p1DotDaily"></span></div>
              <span class="p1-act-lbl">每日活躍</span>
              <span class="p1-act-cd">活躍寶箱</span>
            </button>
            <button class="p1-act-item" onclick="openModal('rankModal')">
              <div class="p1-act-orb gold">🏆</div>
              <span class="p1-act-lbl">開服衝榜</span>
              <span class="p1-act-cd" id="p1CdRank">8d22h</span>
            </button>
            <button class="p1-act-item" onclick="openModal('guildModal')">
              <div class="p1-act-orb">🛡️<span class="red-dot" id="p1DotGuild"></span></div>
              <span class="p1-act-lbl">公會衝榜</span>
              <span class="p1-act-cd">共鬥BOSS</span>
            </button>
          </div>
        </div>

        <div class="p1-right-col">
          <button class="p1-rbtn" onclick="openModal('shopModal')"><span class="ri">💎</span><span class="rl">儲值</span></button>
          <button class="p1-rbtn" onclick="openModal('pvpModal')"><span class="ri">⚔️</span><span class="rl">競技</span><span class="red-dot" id="p1DotPvp"></span></button>
          <button class="p1-rbtn" onclick="openModal('dungeonModal')"><span class="ri">🏰</span><span class="rl">副本</span><span class="red-dot" id="p1DotDung"></span></button>
          <button class="p1-rbtn" onclick="openModal('achModal')"><span class="ri">🏅</span><span class="rl">成就</span><span class="red-dot" id="p1DotAch"></span></button>
          <button class="p1-rbtn pink" onclick="openInteractModal()"><span class="ri">💖</span><span class="rl">互動</span></button>
        </div>
      </div>

      <div class="p1-hero-bubble" id="p1HeroBubble"></div>

      <div class="p1-bottom">
        <div class="p1-nav-left">
          <button class="p1-nav-tab" onclick="openModal('heroModal')"><span class="ni">👑</span><span>女武神</span></button>
          <button class="p1-nav-tab" onclick="openModal('upgradeModal')"><span class="ni">💪</span><span>強化</span></button>
          <button class="p1-nav-tab" onclick="openModal('petModal')"><span class="ni">🐾</span><span>靈寵</span></button>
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

    // 2.2 在原戰場左下角加入「返回大廳」鈕
    const stageWrap = document.getElementById('stageWrap');
    if (stageWrap && !document.getElementById('p1BackLobbyBtn')) {
      const backBtn = document.createElement('button');
      backBtn.id = 'p1BackLobbyBtn';
      backBtn.innerHTML = '🏛️ 返回大廳';
      backBtn.onclick = (e) => { e.stopPropagation(); window.P1UI.enterLobby(); };
      stageWrap.appendChild(backBtn);
    }

    // 2.3 三個專屬商業活動彈窗（使用 .modal 讓既有 closeModals() 也能統一關閉）
    const modalsWrap = document.createElement('div');
    modalsWrap.innerHTML = `
      <!-- A. 七日錯落金卡簽到 -->
      <div class="modal p1-modal" id="p1SignModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-sign-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <img class="p1-sign-bg-hero" id="p1SignHeroImg" src="" alt="" />
          <div class="p1-sign-head">
            <div class="p1-gold-title">✦ 簽到福利 ✦</div>
            <div class="p1-sign-sub" id="p1SignSub">連續登入七日・海量鑽石與裝備箱免費領！</div>
          </div>
          <div id="p1SignGrid"></div>
          <button class="p1-gold-cta" id="p1SignCta" onclick="P1UI.claimSign()">✨ 立即領取今日豪禮</button>
        </div>
      </div>

      <!-- B. 開服慶典大放送 -->
      <div class="modal p1-modal" id="p1LaunchModal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-launch-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div class="p1-launch-title">開服慶典大放送！</div>
          <div class="p1-launch-cd" id="p1LaunchCd">活動時間：12d 22h</div>
          <div class="p1-launch-art" id="p1LaunchArt"></div>
          <div class="p1-launch-orbs">
            <div class="p1-orb-card"><div class="p1-orb-ico">💎</div><div class="p1-orb-t">海量鑽石</div><div class="p1-orb-s">簽到＋任務狂送</div></div>
            <div class="p1-orb-card"><div class="p1-orb-ico">🔮</div><div class="p1-orb-t">秘寶裝備箱</div><div class="p1-orb-s">無限開箱爆神裝</div></div>
            <div class="p1-orb-card"><div class="p1-orb-ico">🐉</div><div class="p1-orb-t">UR 女武神</div><div class="p1-orb-s">11連抽保底UP</div></div>
          </div>
          <button class="p1-gold-cta" onclick="closeModals();openModal('gachaModal')">✨ 前往女武神召喚聖殿</button>
        </div>
      </div>

      <!-- C. 首儲三日豪禮 -->
      <div class="modal p1-modal" id="p1First3Modal" onclick="if(event.target===this)closeModals()">
        <div class="p1-panel p1-f3-panel">
          <button class="p1-x" onclick="closeModals()">✕</button>
          <div class="p1-f3-hero-row">
            <img class="p1-f3-art" id="p1F3HeroImg" src="" alt="" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:11px;font-weight:900;color:#fde68a;">✨ 尊榮啟航限定</div>
              <div style="font-size:19px;font-weight:900;color:#fffbeb;line-height:1.2;margin-top:2px;">登入三日！<br><span style="color:#f5d076;">領價值鑽石 13888 豪禮</span></div>
              <div style="font-size:10px;color:#f9a8d4;font-weight:800;margin-top:5px;">首儲享鑽石雙倍・立即解鎖 VIP1 攻+15%</div>
            </div>
          </div>
          <div class="p1-f3-days" id="p1F3Days"></div>
          <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:7px;">
            <button class="p1-gold-cta" id="p1F3BuyBtn" style="padding:10px 8px;font-size:13px;" onclick="P1UI.buyFirstPack()">NT$ 99 立即解鎖</button>
            <button class="up-btn blue" style="border-radius:99px;font-size:11.5px;min-width:0;" onclick="closeModals();openModal('shopModal')">🎁 儲值/序號</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalsWrap);

    // 點擊大廳女武神立繪：播放問候語音＋微彈＋氣泡
    const heroStage = document.getElementById('p1HeroStage');
    if (heroStage) {
      heroStage.addEventListener('click', () => {
        if (!window.G || !G.ready || !G.data) return;
        if (typeof initAudio === 'function') initAudio();
        const img = document.getElementById('p1LobbyHeroImg');
        if (img && !img.classList.contains('fullbleed')) {
          img.classList.add('bounce');
          setTimeout(() => img.classList.remove('bounce'), 260);
        }
        const hid = G.data.activeHero || 'H1';
        const sid = typeof getEquippedSkinId === 'function' ? getEquippedSkinId(hid) : '';
        const sk = sid && typeof getSkinInfo === 'function' ? getSkinInfo(sid) : null;
        const vp = (window.HERO_VOICES && HERO_VOICES[hid]) || { idle: '指揮官，隨時準備出發！' };
        const line = (sk && sk.idle) || vp.idle;
        const bub = document.getElementById('p1HeroBubble');
        if (bub) {
          bub.textContent = `「${line}」`;
          bub.classList.add('show');
          clearTimeout(P1.bubbleTimer);
          P1.bubbleTimer = setTimeout(() => bub.classList.remove('show'), 3600);
        }
        if (typeof speakHeroLine === 'function') speakHeroLine(hid, line, 'idle', 0, sid, null);
      });
    }
  }

  /* ==================== 3. 偵測自訂大廳背景圖 ==================== */
  async function detectLobbyBg() {
    const candidates = ['bg/lobby.jpg', 'bg/lobby.png', 'bg/lobby.webp'];
    if (typeof probeMedia === 'function') {
      for (const p of candidates) {
        if (await probeMedia(p)) { P1.lobbyBgUrl = p; break; }
      }
    }
    const bgEl = document.getElementById('p1LobbyBg');
    if (bgEl) {
      const fallback = (window.ART_ASSETS && ART_ASSETS.bgLava) || '';
      const url = P1.lobbyBgUrl || fallback;
      if (url) bgEl.style.backgroundImage = `url('${url}')`;
      if (P1.lobbyBgUrl) bgEl.style.filter = 'brightness(0.84) saturate(1.08)';
    }
  }

  /* ==================== 4. 同步大廳即時數值與紅點 ==================== */
  function syncLobbyHUD() {
    if (!window.G || !G.ready || !G.data) return;
    const d = G.data;
    const st = typeof calcDerived === 'function' ? calcDerived() : { cp: 0, vipLv: 0, active: { id: d.activeHero || 'H1' } };
    const inf = typeof isInf === 'function' && isInf();

    const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; };
    const setDot = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('show', !!on); };

    set('p1LvNum', typeof fmt === 'function' ? fmt(d.lv) : d.lv);
    set('p1Srv', d.serverId || 'S1');
    set('p1Name', d.name || '指揮官');
    set('p1Cp', typeof fmt === 'function' ? fmt(st.cp) : st.cp);
    set('p1Dia', inf ? '∞' : (typeof fmt === 'function' ? fmt(d.diamonds) : d.diamonds));

    const vipEl = document.getElementById('p1Vip');
    if (vipEl) {
      vipEl.style.display = st.vipLv > 0 ? 'inline-block' : 'none';
      vipEl.textContent = 'V' + st.vipLv;
    }
    const gmEl = document.getElementById('p1GmBtn');
    if (gmEl) gmEl.style.display = G.isAdmin ? 'flex' : 'none';

    const ticker = document.getElementById('tickerText');
    if (ticker && ticker.textContent) set('p1ChatPreview', ticker.textContent);

    const chestTxt = inf ? '∞' : (typeof fmt === 'function' ? fmt(d.chests) : d.chests);
    set('p1StageProgress', `進度：${d.stage}-${d.wave}｜🔮${chestTxt}`);

    // 活動倒數更新
    const rem = Math.max(0, P1.eventEndTs - Date.now());
    set('p1CdLaunch', fmtCountdown(rem));
    set('p1CdRank', fmtCountdown(Math.max(0, rem - 4 * 86400 * 1000)));
    set('p1LaunchCd', `活動剩餘時間：${fmtCountdown(rem)}`);

    // 同步主立繪（含已換裝時裝）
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
    if (gachaMini && gUrl && !gachaMini.src) gachaMini.src = gUrl;

    // 紅點同步
    const tk = d.tickets || {};
    setDot('p1DotSign', !d.dailySigned);
    setDot('p1DotDaily', !d.dailySigned || (typeof hasClaimableDailyAct === 'function' && hasClaimableDailyAct()));
    setDot('p1DotGuild', !!(G.guild && (d.guildDonateDate !== d.dailyDate || (d.guildBossTries || 0) > 0)));
    setDot('p1DotPvp', inf || (d.pvpTickets || 0) > 0);
    setDot('p1DotDung', inf || ((tk.gold || 0) + (tk.dia || 0) + (tk.chest || 0)) > 0);
    setDot('p1DotAch', typeof hasClaimableAch === 'function' && hasClaimableAch());
  }

  /* ==================== 5. 渲染三個活動彈窗 ==================== */
  function renderSignModal() {
    if (!window.G || !G.data || !window.DAILY_REWARDS) return;
    const d = G.data;
    const streak = Number(d.loginStreak) || 0;
    const signed = !!d.dailySigned;
    const claimedCount = signed ? (((streak - 1) % 7) + 1) : (streak % 7);
    const todayIdx = signed ? -1 : (streak % 7);

    const heroImg = document.getElementById('p1SignHeroImg');
    if (heroImg) heroImg.src = (window.HERO_IMG_MAP && HERO_IMG_MAP.H10) || (typeof getHeroVisualUrl === 'function' ? getHeroVisualUrl(d.activeHero || 'H1') : '');

    const sub = document.getElementById('p1SignSub');
    if (sub) sub.textContent = `已累計簽到 ${streak} 天｜完成七日循環領海量鑽石與覺醒石！`;

    const makeCard = (r, idx, extraCls) => {
      const isClaimed = idx < claimedCount;
      const isReady = idx === todayIdx;
      const isDay7 = idx === 6;
      const stateCls = isClaimed ? 'claimed' : (isReady ? 'ready' : '');
      const stamp = isClaimed
        ? '<span class="p1-day-stamp ok">✓ 已領</span>'
        : (isReady ? '<span class="p1-day-stamp now">今日可領</span>' : '<span class="p1-day-stamp lock">待解鎖</span>');
      return `
        <div class="p1-day-card ${extraCls} ${isDay7 ? 'day7' : ''} ${stateCls}" onclick="${isReady ? 'P1UI.claimSign()' : ''}">
          <div class="p1-day-num">${r.day}</div>
          <div class="p1-day-ico">
            <span style="font-size:${isDay7 ? 20 : 17}px;line-height:1;">${isDay7 ? '👑' : '💎'}</span>
            <span class="p1-day-dia">${r.dia}</span>
          </div>
          <div class="p1-day-extra">🔮${r.chests} 💠${r.stones}</div>
          ${stamp}
        </div>`;
    };

    const r1 = DAILY_REWARDS.slice(0, 4).map((r, i) => makeCard(r, i, i % 2 === 1 ? 'stagger-up' : 'stagger-dn')).join('');
    const r2 = DAILY_REWARDS.slice(4, 7).map((r, i) => makeCard(r, i + 4, i === 1 ? 'stagger-dn' : 'stagger-up')).join('');

    const grid = document.getElementById('p1SignGrid');
    if (grid) grid.innerHTML = `<div class="p1-sign-row r4">${r1}</div><div class="p1-sign-row r3">${r2}</div>`;

    const cta = document.getElementById('p1SignCta');
    if (cta) {
      cta.disabled = signed;
      cta.textContent = signed ? '✅ 今日簽到豪禮已領取（明日再來）' : `✨ 立即領取第 ${(streak % 7) + 1} 日豪禮`;
    }
  }

  function renderLaunchModal() {
    const art = document.getElementById('p1LaunchArt');
    if (art && !art.dataset.built && window.HERO_IMG_MAP) {
      art.dataset.built = '1';
      art.innerHTML = `
        <img src="${HERO_IMG_MAP.H8 || HERO_IMG_MAP.H3}" style="left:2%;height:80%;opacity:0.88;z-index:1;" alt="">
        <img src="${HERO_IMG_MAP.H7 || HERO_IMG_MAP.H2}" style="right:2%;height:82%;opacity:0.9;z-index:1;" alt="">
        <img src="${HERO_IMG_MAP.H9 || HERO_IMG_MAP.H6}" style="left:16%;height:90%;z-index:2;" alt="">
        <img src="${HERO_IMG_MAP.H10 || HERO_IMG_MAP.H1}" style="right:14%;height:98%;z-index:3;" alt="">
      `;
    }
    syncLobbyHUD();
  }

  function renderFirst3Modal() {
    if (!window.G || !G.data) return;
    const pk = (G.config && G.config.shopPacks && G.config.shopPacks[0]) || { price: 99, dia: 1500, chests: 100, stones: 15 };
    const img = document.getElementById('p1F3HeroImg');
    if (img && window.HERO_IMG_MAP) img.src = HERO_IMG_MAP.H10 || HERO_IMG_MAP.H9 || '';

    const days = [
      { d: '第 1 天', r1: ['💎', `鑽石 ×${pk.dia * 2}`], r2: ['👑', 'VIP1 攻+15%'] },
      { d: '第 2 天', r1: ['🔮', `裝備箱 ×${pk.chests}`], r2: ['💠', `覺醒石 ×${pk.stones}`] },
      { d: '第 3 天', r1: ['⚔️', '戰力飛升組'], r2: ['🎁', '高階養成禮'] }
    ];
    const box = document.getElementById('p1F3Days');
    if (box) {
      box.innerHTML = days.map(item => `
        <div class="p1-f3-card">
          <div class="p1-f3-daylbl">${item.d}</div>
          <div class="p1-f3-rew"><span style="font-size:20px;">${item.r1[0]}</span><b>${item.r1[1]}</b></div>
          <div class="p1-f3-rew"><span style="font-size:18px;">${item.r2[0]}</span><b>${item.r2[1]}</b></div>
        </div>`).join('');
    }
    const bought = (Number(G.data.vipExp) || 0) >= (pk.price || 99);
    const btn = document.getElementById('p1F3BuyBtn');
    if (btn) {
      btn.textContent = bought ? '✅ 已達成首儲資格（前往儲值中心）' : `NT$ ${pk.price} 立即解鎖豪禮`;
    }
  }

  /* ==================== 6. 對外操作介面 ==================== */
  window.P1UI = {
    enterBattle() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('equip');
      P1.inLobby = false;
      const el = document.getElementById('p1Lobby');
      if (el) el.classList.add('hidden');
    },
    enterLobby() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof playSfx === 'function') playSfx('flip');
      P1.inLobby = true;
      syncLobbyHUD();
      const el = document.getElementById('p1Lobby');
      if (el) el.classList.remove('hidden');
    },
    openSign() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderSignModal();
      const m = document.getElementById('p1SignModal');
      if (m) { m.classList.add('open'); G.modalOpen = true; }
    },
    claimSign() {
      if (!window.G || !G.data || G.data.dailySigned) return;
      if (typeof claimDailySign === 'function') claimDailySign();
      renderSignModal();
      syncLobbyHUD();
      if (typeof showToast === 'function') showToast('🎉 簽到成功！豪禮已發放至背包！');
    },
    openLaunch() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderLaunchModal();
      const m = document.getElementById('p1LaunchModal');
      if (m) { m.classList.add('open'); G.modalOpen = true; }
    },
    openFirst3() {
      if (typeof initAudio === 'function') initAudio();
      if (typeof closeModals === 'function') closeModals();
      renderFirst3Modal();
      const m = document.getElementById('p1First3Modal');
      if (m) { m.classList.add('open'); G.modalOpen = true; }
    },
    buyFirstPack() {
      const pk = (G.config && G.config.shopPacks && G.config.shopPacks[0]) || { price: 99 };
      if ((Number(G.data.vipExp) || 0) >= (pk.price || 99)) {
        if (typeof closeModals === 'function') closeModals();
        if (typeof openModal === 'function') openModal('shopModal');
        return;
      }
      if (typeof copyShopOrder === 'function') copyShopOrder(0);
    }
  };

  /* ==================== 7. 等待原本遊戲初始化完成後自動掛載 ==================== */
  function bootWhenReady() {
    P1.eventEndTs = getEventEndTs();
    injectStyles();
    injectDOM();

    const waitTimer = setInterval(() => {
      if (window.G && G.ready && G.data) {
        clearInterval(waitTimer);
        if (P1.initDone) return;
        P1.initDone = true;
        detectLobbyBg();
        syncLobbyHUD();
        P1.syncTimer = setInterval(syncLobbyHUD, 600);
      }
    }, 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWhenReady);
  } else {
    bootWhenReady();
  }
})();