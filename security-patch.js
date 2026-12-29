/* ============================================================================
 * 🛡️ 緋紅女武神 RPG — 安全補丁 V2.1 (security-patch.js)
 * 修正：管理員本人保留 GM／體檢；一般玩家徹底移除 GM；全站補齊聊天 XSS 轉義
 * ============================================================================ */
(function () {
  if (window.__SEC_PATCH_V2__) return;
  window.__SEC_PATCH_V2__ = true;

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  window.escHtml = escHtml;

  function patchChatXss() {
    if (typeof window.renderChatMessages !== 'function') return;
    window.renderChatMessages = function (list, ch) {
      const box = document.getElementById('chatBox');
      if (!box || !window.G || ch !== G.chatChannel) return;
      if (!list || list.length === 0) {
        box.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:30px 10px;font-size:12px;">${ch === 'guild' && !G.guild ? '⚠️ 請先加入公會即可開啟公會頻道！' : '目前尚無發言，快來打聲招呼吧！'}</div>`;
        return;
      }
      const myUid = (typeof UID !== 'undefined' && UID) || (G.data && G.data.uid) || '';
      box.innerHTML = list.map(m => `
        <div class="chat-msg ${m.uid === myUid ? 'me' : ''}">
          <div class="chat-meta">
            <span class="c-srv">${escHtml(m.serverId || 'S1')}</span>
            ${m.vipLv > 0 ? `<span class="c-vip">V${Number(m.vipLv) || 0}</span>` : ''}
            ${m.guildName ? `<span class="c-gld">${escHtml(m.guildName)}</span>` : ''}
            <b style="color:${m.uid === myUid ? 'var(--gold)' : '#f8fafc'}">${escHtml(m.name)}</b>
            <span style="margin-left:auto;color:#64748b;font-size:9.5px;">${escHtml(m.timeStr)}</span>
          </div>
          <div style="color:#e2e8f0;word-break:break-word;">${escHtml(m.text)}</div>
        </div>`).join('');
      box.scrollTop = box.scrollHeight;
    };
  }

  function applyRoleGuard() {
    patchChatXss();
    if (!window.G || !G.ready) return;

    if (G.isAdmin) {
      const gmBtn = document.getElementById('gmBtn');
      const fp = document.getElementById('fpsPill');
      if (gmBtn) gmBtn.style.display = 'flex';
      if (fp) fp.style.display = 'flex';
      return;
    }

    ['gmBtn', 'gmModal', 'fpsPill', 'diagModal', 'maintAdminBar', 'p1GmBtn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    ['initGmModal', 'gmLogin', 'gmRefreshData', 'gmExecModify', 'gmSaveConfig', 'runFullDiagnostics'].forEach(fn => {
      if (typeof window[fn] === 'function') window[fn] = function () {};
    });
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if ((window.G && G.ready) || tries > 200) {
      clearInterval(timer);
      if (window.G && G.ready) applyRoleGuard();
    }
  }, 150);
})();
