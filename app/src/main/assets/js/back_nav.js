// =========================================================================
// TELEFONUN GERİ TUŞU: uygulamadan çıkmak yerine bir adım geri gider.
//  Sıra: en üstteki açık pencere/sayfa kapanır → oyun/çevrimiçi içinde bir
//  üst ekrana dönülür → menüler kapanır → Oda sekmesine dönülür → Oda'dayken
//  "çıkmak için tekrar bas" uyarısı, 2 sn içinde ikinci basışta çıkılır.
//  Android (MainActivity) window.__bdcHandleBack() çağırır; false dönerse
//  uygulama arka plana alınır.
// =========================================================================
(function () {
  const IGNORE_IDS = ['coachCard', 'appToast', 'roomReactLayer', 'onlineTourCard'];
  const CLOSE_SELECTORS = ['[data-back]', '.app-sheet-close', '[aria-label="Kapat"]', '[title="Kapat"]', '[title="Oyunlardan çık"]'];
  const CLOSE_TEXTS = ['✕', '×', '✖', '◀', '←', 'Kapat', 'Vazgeç', 'İptal', 'Geri', 'Close', 'Cancel', 'Back'];
  let lastBackAt = 0;

  function isShown(el) {
    if (!el || !el.isConnected) return false;
    if (el.classList.contains('hidden')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  // A "screen" is a fixed layer covering most of the viewport (sheets, modals,
  // game overlay, online hub, dialogs...). Nav bars and toasts are too small.
  function bigFixedLayers() {
    const W = window.innerWidth, H = window.innerHeight;
    const out = [];
    document.querySelectorAll('body *').forEach(el => {
      if (IGNORE_IDS.includes(el.id)) return;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed') return;
      if (cs.pointerEvents === 'none') return;
      if (!isShown(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < W * 0.6 || r.height < H * 0.45) return;
      const z = parseInt(cs.zIndex, 10);
      out.push({ el, z: isNaN(z) ? 0 : z });
    });
    // Highest z wins; with equal z the later one in the DOM is on top.
    out.sort((a, b) => (a.z - b.z) || (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return out.map(o => o.el);
  }

  function findCloseButton(root) {
    for (const sel of CLOSE_SELECTORS) {
      const b = [...root.querySelectorAll(sel)].find(isShown);
      if (b) return b;
    }
    return [...root.querySelectorAll('button')].find(b => isShown(b) && !b.disabled && CLOSE_TEXTS.includes(b.textContent.trim())) || null;
  }

  function mobileDocked() {
    return typeof currentMobileTab !== 'undefined' && window.innerWidth < 1024 &&
      ['games', 'avatarpet', 'shop', 'settings'].includes(currentMobileTab);
  }

  function closeLayer(el) {
    const id = el.id;
    if (id === 'launchMenu') { if (typeof launchChoose === 'function') launchChoose('offline'); else el.classList.add('hidden'); return true; }
    if (id === 'onlineHub') {
      if (typeof onlineSub !== 'undefined' && onlineSub) { onlineSub = null; renderOnlineHub(); return true; }
      if (typeof onlineTab !== 'undefined' && onlineTab !== 'home') { onlineGo('home'); return true; }
      closeOnlineHub();
      if (typeof updateOnlineModeBtn === 'function') updateOnlineModeBtn();
      return true;
    }
    if (id === 'powerSaveOverlay' && typeof exitPowerSaveMode === 'function') { exitPowerSaveMode(); return true; }
    if (id === 'countdownOverlay') return true; // 3 sn'lik geri sayım; kendiliğinden biter
    // Mobile tabs (Oyun Salonu, Çalışma Arkadaşım, Mağaza, Ayarlar) are docked
    // modals: going back means returning to the room.
    if (/^modal/.test(id) && mobileDocked()) { switchMobileTab('room'); return true; }
    if (/^modal/.test(id) && typeof openModal === 'function') { openModal('none'); return true; }
    const btn = findCloseButton(el);
    if (btn) { btn.click(); return true; }
    // Last resort: a tap on the dimmed backdrop closes most dialogs.
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return true;
  }

  function handleBack() {
    try {
      // 1) The top-most open screen/dialog.
      const layers = bigFixedLayers();
      if (layers.length) return closeLayer(layers[layers.length - 1]);

      // 2) Small popovers and menus in the room.
      const pop = ['roomMoreMenu', 'posePickerPopover'].map(i => document.getElementById(i)).find(isShown);
      if (pop) { pop.classList.add('hidden'); return true; }

      // 3) Full-screen focus view.
      if (document.body.classList.contains('focus-fullscreen') && typeof exitFocusFullscreenMode === 'function') {
        exitFocusFullscreenMode();
        return true;
      }

      // 4) Any other tab goes back to the room.
      if (typeof currentMobileTab !== 'undefined' && currentMobileTab !== 'room' && typeof switchMobileTab === 'function') {
        switchMobileTab('room');
        return true;
      }
      if (window.innerWidth >= 1024 && typeof openModal === 'function') {
        const anyModal = [...document.querySelectorAll('[id^="modal"]')].some(isShown);
        if (anyModal) { openModal('none'); return true; }
      }
    } catch (e) { /* bir hata olursa çıkış davranışına düş */ }

    // 5) Home screen: press twice to leave.
    const now = Date.now();
    if (now - lastBackAt < 2000) { lastBackAt = 0; return false; }
    lastBackAt = now;
    if (typeof appToast === 'function') appToast(typeof tr === 'function' ? tr('Çıkmak için tekrar geri bas') : 'Çıkmak için tekrar geri bas', 1800);
    return true;
  }

  window.__bdcHandleBack = handleBack;

  // Browser (web build): the hardware/gesture back on phones is a history pop.
  const touchPhone = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  if (typeof window.AndroidStreakBridge === 'undefined' && touchPhone && window.history && history.pushState) {
    try {
      history.replaceState({ bdc: 0 }, '');
      history.pushState({ bdc: 1 }, '');
      window.addEventListener('popstate', () => {
        if (handleBack()) history.pushState({ bdc: 1 }, '');
        else history.back();
      });
    } catch (e) {}
  }
})();
