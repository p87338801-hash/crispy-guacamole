/* ============================================================================
 * 🛡️ 緋紅女武神 RPG — Phase 4 玩家端權限隔離與資安加固 (security-patch.js)
 * 1. 徹底移除玩家端 GM / 體檢 DOM 與全域管理指令（後台移至獨立 admin.html）
 * 2. 修補聊天室與公會 XSS（全面跳脫 HTML 標籤與引號）
 * 3. 攔截抽卡動畫期間誤關遮罩、進入背景暫停聊天輪詢、防 iOS 重複喚醒、跨午夜換日刷新
 * ============================================================================ */
(function () {
  if (window.__P4_SEC_LOADED__) return;
  window.__P4_SEC_LOADED__ = true;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // 1. 立即淨化網址列中的 ?uid=（避免被分享或肉眼看到 UID）
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('uid')) {
      u.searchParams.delete('uid');
      window.history.replaceState({}, '', u.pathname + (u.search || '') + (u.hash || ''));
    }
  } catch {}

  // 2. 徹底隔離 GM 與體檢元件（玩家端不顯示任何管理員介面）
  function purgeAdminSurface() {
    ['gmBtn', 'gmModal', 'fpsPill', 'diagModal', 'maintAdminBar', 'p1GmBtn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    [
      'initGmModal', 'gmLogin', 'gmRefreshData', 'gmExecModify',
      'gmDeletePlayer', 'gmGiveAllPlayers', 'gmCreateCode', 'gmSaveConfig',
      'gmSendBroadcast', 'gmClearWorldChat', 'runFullDiagnostics'
    ].forEach(fn => {
      if (typeof window[fn] === 'function') window[fn] = function () {};
    });
  }

  // 3. 修補聊天室 XSS 輸出
  function patchChatXss() {
    if (typeof window.renderChatMessages !== 'function') return;
    window.renderChatMessages = function (list, ch) {
      const box = document.getElementById('chatBox');
      if (!box || !window.G || ch !== G.chatChannel) return;
      if (!list || list.length === 0) {
        box.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:30px 10px;font-size:12px;">${ch === 'guild' && !G.guild ? '⚠️ 請先加入公會即可開啟公會頻道！' : '目前尚無發言，快來打聲招呼吧！'}</div>`;
        return;
      }
      const myUid = typeof UID !== 'undefined' ? UID : '';
      box.innerHTML = list.map(m => `
        <div class="chat-msg ${m.uid === myUid ? 'me' : ''}">
          <div class="chat-meta">
            <span class="c-srv">${esc(m.serverId || 'S1')}</span>
            ${m.vipLv > 0 ? `<span class="c-vip">V${Number(m.vipLv) || 0}</span>` : ''}
            ${m.guildName ? `<span class="c-gld">${esc(m.guildName)}</span>` : ''}
            <b style="color:${m.uid === myUid ? 'var(--gold)' : '#f8fafc'}">${esc(m.name)}</b>
            <span style="margin-left:auto;color:#64748b;font-size:9.5px;">${esc(m.timeStr)}</span>
          </div>
          <div style="color:#e2e8f0;word-break:break-word;">${esc(m.text)}</div>
        </div>`).join('');
      box.scrollTop = box.scrollHeight;
    };
  }

  // 4. 修補抽卡動畫期間點擊遮罩誤關導致閃電外洩
  function patchModalGuard() {
    if (typeof window.closeModals !== 'function') return;
    const origClose = window.closeModals;
    window.closeModals = function () {
      if (window.G && G.gachaBusy) {
        if (typeof showToast === 'function') showToast('✨ 召喚儀式進行中，請稍候片刻...');
        return;
      }
      return origClose.apply(this, arguments);
    };
  }

  // 5. 防 iOS LINE WebView 切回重複觸發 resumeInteractFromBg + 背景停聊天輪詢
  function patchLifecycle() {
    if (typeof window.resumeInteractFromBg === 'function') {
      const origResume = window.resumeInteractFromBg;
      let lastResumeTs = 0;
      window.resumeInteractFromBg = function () {
        const now = Date.now();
        if (now - lastResumeTs < 500) return;
        lastResumeTs = now;
        return origResume.apply(this, arguments);
      };
    }

    document.addEventListener('visibilitychange', () => {
      if (!window.G) return;
      if (document.visibilityState === 'hidden') {
        if (G.chatTimer) { clearInterval(G.chatTimer); G.chatTimer = null; }
      } else {
        const cm = document.getElementById('chatModal');
        if (cm && cm.classList.contains('open') && !G.chatTimer && typeof loadChat === 'function') {
          loadChat();
          G.chatTimer = setInterval(loadChat, 8000);
        }
      }
    });

    // 跨午夜 00:00 自動換日同步（避免掛機過夜簽到與門票沒刷新）
    let knownDate = new Date().toLocaleDateString('sv-SE');
    setInterval(() => {
      if (!window.G || !G.ready || !G.data) return;
      const cur = new Date().toLocaleDateString('sv-SE');
      if (cur !== knownDate) {
        knownDate = cur;
        if (typeof syncCloud === 'function') syncCloud(false);
        if (typeof showToast === 'function') showToast('🌅 已跨日！重新載入即可領取今日新簽到與門票');
      }
    }, 60000);
  }

  // 6. 移除儲值視窗寫死的開服碼提示（避免活動結束還掛在介面上）
  function cleanShopHint() {
    const shop = document.getElementById('shopModal');
    if (!shop) return;
    shop.querySelectorAll('.gm-label').forEach(el => {
      if (el.textContent.includes('開服碼：VIP666')) {
        el.textContent = '🎁 輸入儲值序號 / 時裝禮包碼';
      }
    });
  }

  function boot() {
    purgeAdminSurface();
    cleanShopHint();
    patchChatXss();
    patchModalGuard();
    patchLifecycle();

    const wait = setInterval(() => {
      if (window.G && G.ready) {
        clearInterval(wait);
        purgeAdminSurface();
        setTimeout(purgeAdminSurface, 800);
      }
    }, 200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();