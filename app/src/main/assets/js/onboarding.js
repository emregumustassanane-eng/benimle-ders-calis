// =========================================================================
// İLK AÇILIŞ: BOŞ VE HARAP ODA + ÇALIŞMA ARKADAŞININ ANLATTIĞI TUR
//  Yeni kullanıcı hazır dekorlarla değil, tozlu ve boş bir odayla başlar;
//  evcil hayvan da yoktur. Başlangıç avatarı samimi bir dille her şeyi
//  yaparak öğretir: temizlik (dokunma + altın), giydirme, ilk eşya (hediye
//  lamba), ilk dost (hediye hayvan), Tek Tuşla Başla ve oyun biletleri.
//  Eski kullanıcılar etkilenmez (odası kayıtlı olan herkes "eski" sayılır).
// =========================================================================
const ONBOARD_KEY = 'studyWithMe_onboard_v1';
const ONBOARD_GIFT_PETS = ['cat', 'dog', 'bunny', 'hamster'];
const ONBOARD_DIRT_GOLD = 15;

const onboardState = { fresh: false, stage: 'done', cleaned: [], noPet: false, gold: 0 };
(function initOnboardState() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(ONBOARD_KEY) || 'null'); } catch (e) {}
  if (saved) { Object.assign(onboardState, saved); return; }
  const isNew = window.__bdcFreshInstall === true;
  if (isNew) Object.assign(onboardState, { fresh: true, stage: 'hello', cleaned: [], noPet: true, gold: 0 });
  saveOnboard();
})();

function saveOnboard() {
  try { localStorage.setItem(ONBOARD_KEY, JSON.stringify(onboardState)); } catch (e) {}
}

// ---------------------------------------------------------------- DUST AFTER 2 DAYS AWAY
// Uygulamaya 2 gün (48 saat) girilmezse oda yeniden toz tutar; temizlemek
// için parıldayan yerlere dokunulur (her biri biraz altın verir).
const LAST_SEEN_KEY = 'studyWithMe_lastSeen_v1';
const DUST_AFTER_MS = 2 * 24 * 60 * 60 * 1000;
const DUST_CLEAN_GOLD = 10;

function checkRoomDust() {
  let last = 0;
  try { last = Number(localStorage.getItem(LAST_SEEN_KEY) || 0); } catch (e) {}
  const now = Date.now();
  if (last && now - last >= DUST_AFTER_MS && onboardState.stage === 'done' && !onboardState.dusty) {
    onboardState.dusty = true;
    onboardState.cleaned = (onboardState.cleaned || []).filter(id => id.indexOf('d_') !== 0);
    saveOnboard();
    const days = Math.floor((now - last) / 86400000);
    setTimeout(() => {
      if (typeof invalidateRoomScene === 'function') invalidateRoomScene();
      if (typeof drawRoomScene === 'function') drawRoomScene();
      const bubble = document.getElementById('avatarBubbleText');
      if (bubble) bubble.textContent = '"' + days + ' gündür yoktun, oda toz tuttu! 🕸️ Parıldayan yerlere dokunup temizleyelim mi?"';
      if (typeof playAvatarAnim === 'function') playAvatarAnim('talk', { loops: 3 });
      if (typeof appToast === 'function') appToast('🧹 Oda ' + days + ' gündür bakımsız kaldı: tozlara dokunarak temizle', 3200);
    }, 1500);
  }
  markRoomSeen(true);
}

let roomSeenAt = 0;
function markRoomSeen(force) {
  const now = Date.now();
  if (!force && now - roomSeenAt < 60000) return;
  roomSeenAt = now;
  try { localStorage.setItem(LAST_SEEN_KEY, String(now)); } catch (e) {}
}
// "Girdi" sayılması için dokunmak yeterli; arka planda açık kalması sayılmaz.
document.addEventListener('pointerdown', () => markRoomSeen(false), true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkRoomDust(); });
(function hookNativeVisibility() {
  const raw = window.onNativeAppVisibility;
  window.onNativeAppVisibility = function (visible) {
    if (visible) checkRoomDust();
    if (typeof raw === 'function') return raw.apply(this, arguments);
  };
})();

function roomHasNoPet() { return !!onboardState.noPet; }
function onboardActive() { return onboardState.stage !== 'done'; }

// ---------------------------------------------------------------- EMPTY ROOM
// Formerly free decorations now have to be earned by fresh users.
const ONBOARD_PRICES = {
  rug: { round_beige: 60 }, window: { sunny: 80 }, curtain: { cream: 50 }, wallDecor: { mountain: 70 },
  shelf: { books: 90 }, lights: { warm: 80 }, floorLeft: { monstera: 70 }, floorRight: { paper_bin: 30 },
  deskItem: { lamp: 60, pencil_cup: 40 }, ceiling: { pendant: 60 }
};
if (onboardState.fresh && typeof ROOM_CATEGORIES !== 'undefined') {
  ROOM_CATEGORIES.forEach(cat => {
    const map = ONBOARD_PRICES[cat.key];
    if (!map) return;
    cat.items().forEach(it => { if (map[it.id] != null) it.price = map[it.id]; });
  });
  if (!localStorage.getItem('studyWithMe_room_v1') && typeof roomState !== 'undefined') {
    Object.assign(roomState, {
      rug: 'none', curtain: 'none', deskItem: 'none', wallDecor: 'none', shelf: 'none', lights: 'none',
      ceiling: 'none', floorLeft: 'none', floorRight: 'none', owned: []
    });
    try { localStorage.setItem('studyWithMe_room_v1', JSON.stringify(roomState)); } catch (e) {}
  }
}

// The cat used to be everyone's free starter; fresh users pick one gift pet instead.
if (onboardState.fresh && typeof PET_META !== 'undefined' && PET_META.cat && !PET_META.cat.price) PET_META.cat.price = 2500;

// ---------------------------------------------------------------- DIRT (tap to clean)
// Spots hidden under a button/card are nudged into view (see updateDirtLift).
const dirtLift = {};

function onboardDirtSpots(L) {
  if (!L) return [];
  const raw = dirtSpotsRaw(L);
  return raw.map(s => (dirtLift[s.id] ? Object.assign({}, s, { y: s.y + dirtLift[s.id] }) : s));
}

function dirtSpotsRaw(L) {
  const floorY = Math.min(L.H - 12, L.itemBase - 8);
  // Room left alone for 2+ days: dust and webs come back (no moving box).
  if (onboardState.dusty && !onboardActive()) return [
    { id: 'd_web_l', kind: 'web', x: 0, y: L.ceil, w: 16, h: 14, flip: false },
    { id: 'd_web_r', kind: 'web', x: 144, y: L.ceil, w: 16, h: 14, flip: true },
    { id: 'd_web_win', kind: 'web', x: L.win.x + L.win.w - 12, y: L.win.y, w: 12, h: 10, flip: true },
    { id: 'd_dust_l', kind: 'dust', x: 10, y: floorY, w: 18, h: 7 },
    { id: 'd_dust_m', kind: 'dust', x: 70, y: floorY + 1, w: 16, h: 6 },
    { id: 'd_dust_r', kind: 'dust', x: 128, y: floorY, w: 18, h: 7 }
  ];
  return [
    { id: 'web_l', kind: 'web', x: 0, y: L.ceil, w: 16, h: 14, flip: false },
    { id: 'web_r', kind: 'web', x: 144, y: L.ceil, w: 16, h: 14, flip: true },
    { id: 'web_win', kind: 'web', x: L.win.x + L.win.w - 12, y: L.win.y, w: 12, h: 10, flip: true },
    { id: 'stain', kind: 'stain', x: 100, y: Math.max(L.ceil + 8, L.decorBottom - 22), w: 16, h: 12 },
    { id: 'dust_l', kind: 'dust', x: 8, y: floorY, w: 18, h: 7 },
    { id: 'box', kind: 'box', x: 134, y: floorY - 8, w: 16, h: 14 }
  ];
}

function onboardDirtLeft(L) { return onboardDirtSpots(L).filter(s => !onboardState.cleaned.includes(s.id)); }

// If a card/button sits on top of a dirt spot, move the spot (a few pixels per
// pass) until a tap on it reaches the room canvas.
let dirtLiftAt = 0;
function updateDirtLift(L) {
  const now = Date.now();
  if (now - dirtLiftAt < 400 || typeof roomScene === 'undefined' || !roomScene.canvas) return;
  dirtLiftAt = now;
  const cv = roomScene.canvas;
  const rect = cv.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const sx = rect.width / ROOM_W, sy = rect.height / roomScene.H;
  let moved = false;
  onboardDirtLeft(L).forEach(s => {
    const cx = rect.left + (s.x + s.w / 2) * sx, cy = rect.top + (s.y + s.h / 2) * sy;
    if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return;
    const el = document.elementFromPoint(cx, cy);
    if (!el || el === cv || cv.contains(el) || el.closest('#coachCard')) return;
    const raw = dirtSpotsRaw(L).find(r => r.id === s.id);
    const lift = dirtLift[s.id] || 0;
    const step = raw.y < L.H / 2 ? 4 : -4;   // top spots go down, floor spots go up
    if (Math.abs(lift + step) > L.H * 0.45) return;
    dirtLift[s.id] = lift + step;
    moved = true;
  });
  if (moved && typeof drawRoomScene === 'function') requestAnimationFrame(() => drawRoomScene());
}

const onboardFx = [];

function drawOnboardDirt(ctx, L) {
  const spots = onboardDirtLeft(L);
  if (!spots.length && !onboardFx.length) return;
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const total = onboardDirtSpots(L).length;
  // The room is dim and dusty until it's cleaned.
  if (spots.length) px(0, 0, ROOM_W, L.H, 'rgba(24,14,8,' + (0.32 * spots.length / total).toFixed(3) + ')');
  const t = typeof roomScene !== 'undefined' ? roomScene.tick : 0;
  spots.forEach(s => {
    if (s.kind === 'web') {
      const c = 'rgba(230,226,218,0.75)';
      for (let i = 0; i < s.w; i++) {
        const x = s.flip ? s.x + s.w - 1 - i : s.x + i;
        px(x, s.y + Math.floor(i * s.h / s.w), 1, 1, c); // diagonal
        if (i % 4 === 0) px(x, s.y, 1, Math.max(1, s.h - Math.floor(i * s.h / s.w)), 'rgba(230,226,218,0.35)');
      }
      for (let r = 4; r < s.h; r += 4) for (let i = 0; i < r; i++) px(s.flip ? s.x + s.w - 1 - i : s.x + i, s.y + r - Math.floor(i * 0.6), 1, 1, 'rgba(230,226,218,0.5)');
      px(s.flip ? s.x + 3 : s.x + s.w - 4, s.y + 6, 2, 2, '#2a2024'); // spider
    } else if (s.kind === 'stain') {
      px(s.x + 2, s.y + 2, s.w - 4, s.h - 4, 'rgba(70,52,34,0.55)');
      px(s.x, s.y + 4, s.w, s.h - 8, 'rgba(70,52,34,0.4)');
      px(s.x + 5, s.y + s.h - 2, 2, 3, 'rgba(70,52,34,0.5)');
    } else if (s.kind === 'dust') {
      px(s.x + 3, s.y + 2, s.w - 6, s.h - 2, '#8f8476'); px(s.x, s.y + 4, s.w, s.h - 4, '#7d7366');
      px(s.x + 6, s.y, 5, 2, '#a1978a');
    } else if (s.kind === 'box') {
      px(s.x, s.y + 2, s.w, s.h - 2, '#b38955'); px(s.x, s.y + 2, s.w, 2, '#c79d68');
      px(s.x + s.w / 2 - 1, s.y + 2, 2, s.h - 2, '#8a6438'); px(s.x - 1, s.y, 6, 3, '#c79d68'); px(s.x + s.w - 5, s.y, 6, 3, '#c79d68');
    }
    // A soft sparkle shows what can be tapped
    if ((t + s.x) % 10 < 3) { px(s.x + s.w / 2, s.y - 2, 1, 3, '#ffe9a8'); px(s.x + s.w / 2 - 1, s.y - 1, 3, 1, '#ffe9a8'); }
  });
  for (let i = onboardFx.length - 1; i >= 0; i--) {
    const f = onboardFx[i];
    const k = 12 - f.life;
    [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, 1]].forEach(([dx, dy]) => px(f.x + dx * k, f.y + dy * k, 1, 1, '#fff2b0'));
    if (f.life > 4) px(f.x - 5, f.y - 8 - k, 11, 1, 'rgba(0,0,0,0)');
    f.life--;
    if (f.life <= 0) onboardFx.splice(i, 1);
  }
}

if (typeof window.drawRoomScene === 'function') {
  const _drawRoomSceneRaw = window.drawRoomScene;
  window.drawRoomScene = function () {
    _drawRoomSceneRaw.apply(this, arguments);
    const sc = typeof roomScene !== 'undefined' ? roomScene : null;
    if (sc && sc.ctx && sc.layers && (onboardState.fresh || onboardState.dusty || onboardState.replay)) {
      drawOnboardDirt(sc.ctx, sc.layers.L);
      updateDirtLift(sc.layers.L);
    }
  };
}

function onboardTap(e) {
  if ((!onboardState.fresh && !onboardState.dusty && !onboardState.replay) || typeof roomScene === 'undefined' || !roomScene.layers) return;
  const L = roomScene.layers.L;
  const rect = roomScene.canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * ROOM_W;
  const y = (e.clientY - rect.top) / rect.height * roomScene.H;
  const hit = onboardDirtLeft(L).find(s => x >= s.x - 4 && x <= s.x + s.w + 4 && y >= s.y - 4 && y <= s.y + s.h + 4);
  if (!hit) return;
  e.stopImmediatePropagation();
  const dustMode = onboardState.dusty && !onboardActive();
  // Rehberden tekrar oynanan turda temizlik altın kazandırmaz.
  const reward = onboardState.replay ? 0 : dustMode ? DUST_CLEAN_GOLD : ONBOARD_DIRT_GOLD;
  onboardState.cleaned.push(hit.id);
  if (!dustMode) onboardState.gold += reward;
  saveOnboard();
  if (reward && typeof ecoAddGold === 'function') ecoAddGold(reward);
  onboardFx.push({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2, life: 12 });
  if (typeof playSoftChime === 'function') playSoftChime(880, 0.08);
  const left = onboardDirtLeft(L).length;
  appToast((hit.kind === 'box' ? '📦 Koli kaldırıldı' : hit.kind === 'web' ? '🕸️ Örümcek ağı temizlendi' : '🧽 Temizlendi') + (reward ? ' • +' + reward + ' 🪙' : '') + (left ? ' • ' + left + ' kaldı' : ''), 1600);
  if (dustMode && !left) {
    onboardState.dusty = false;
    saveOnboard();
    if (typeof playAvatarAnim === 'function') playAvatarAnim('celebrate', { loops: 2 });
    const bubble = document.getElementById('avatarBubbleText');
    if (bubble) bubble.textContent = '"Oh be, oda yine pırıl pırıl! ✨ Hadi çalışalım."';
  }
  drawRoomScene();
  if (onboardState.stage === 'clean') { if (!left) setTimeout(() => onboardGo('cleaned'), 500); else renderCoach(); }
}

// ---------------------------------------------------------------- FIRST PET / GIFT LAMP
function adoptFirstPet(id) {
  if (!ONBOARD_GIFT_PETS.includes(id)) {
    const names = ONBOARD_GIFT_PETS.map(g => (PET_SPECIES.find(s => s.id === g) || {}).name).join(', ');
    appToast('İlk hediye dostun şunlardan biri olabilir: ' + names, 3200);
    return;
  }
  petState.ownedPets = [id];
  petState.activeSpecies = id;
  onboardState.noPet = false;
  saveOnboard();
  savePetState();
  if (typeof syncPetToWidget === 'function') syncPetToWidget();
  if (typeof renderPetsModal === 'function') renderPetsModal();
  if (typeof invalidateRoomScene === 'function') invalidateRoomScene();
  if (typeof playSoftChime === 'function') playSoftChime(783.99, 0.18);
  if (onboardState.stage === 'pet') setTimeout(() => onboardGo('pet_done'), 400);
}

function onboardGiftLamp() {
  if (!roomState.owned.includes('deskItem:lamp')) roomState.owned.push('deskItem:lamp');
  roomState.deskItem = 'lamp';
  if (typeof saveRoomState === 'function') saveRoomState();
  else try { localStorage.setItem('studyWithMe_room_v1', JSON.stringify(roomState)); } catch (e) {}
  if (typeof invalidateRoomScene === 'function') invalidateRoomScene();
  if (typeof playSoftChime === 'function') playSoftChime(659.25, 0.15);
}

// ---------------------------------------------------------------- THE TOUR
// Each step: what the buddy says, buttons, and an optional highlighted element.
function petNameNow() {
  try { return petState.petsData[petState.activeSpecies].customName; } catch (e) { return 'Dostumuz'; }
}

const ONBOARD_STEPS = {
  hello: () => ({
    anim: 'wave',
    text: 'Selaam! 👋 Ben senin çalışma arkadaşınım. Bundan sonra hep yanında olacağım. Yalnız… burası biraz harap olmuş, değil mi? 😅 Gel, birlikte burayı yuvamıza çevirelim!',
    buttons: [{ label: 'Hadi başlayalım!', go: 'clean', primary: true }]
  }),
  clean: () => {
    const L = roomScene.layers && roomScene.layers.L;
    const total = onboardDirtSpots(L).length, left = onboardDirtLeft(L).length;
    return {
      anim: 'talk',
      text: 'Önce şu tozdan kurtulalım. Odada parıldayan yerlere <b>dokun</b>: örümcek ağları, leke, toz, koli…' + (onboardState.replay ? '' : ' Her temizlik sana biraz altın 🪙 kazandırır!'),
      progress: (total - left) + ' / ' + total + ' temizlendi',
      onShow: () => { if (typeof switchMobileTab === 'function' && window.innerWidth < 1024) switchMobileTab('room'); else openModal('none'); },
      buttons: []
    };
  },
  cleaned: () => ({
    anim: 'celebrate',
    text: onboardState.replay ? 'Pırıl pırıl oldu! ✨ Altını çalışarak kazanırsın: her odak dakikası cebine altın koyar.' : 'Pırıl pırıl oldu! ✨ Bak, temizlik sana <b>' + onboardState.gold + ' altın</b> kazandırdı. Asıl altın çalışınca gelir ama: her odak dakikası cebine altın koyar.',
    buttons: [{ label: 'Süper!', go: 'dress', primary: true }]
  }),
  dress: () => ({
    anim: 'talk',
    text: 'Bu arada üstüm başım da pek bakımsız 🙈 <b>Beni buradan giydirebilirsin!</b> Saçımı, kıyafetimi, gözlüğümü sen seç.',
    target: window.innerWidth < 1024 ? '#mtab-avatarpet' : null,
    buttons: [{ label: '👕 Beni giydir', act: () => { openBuddy('avatar'); onboardGo('dress_in'); }, primary: true }, { label: 'Sonra', go: 'decor' }]
  }),
  dress_in: () => ({
    anim: 'talk',
    compact: true,
    text: 'Oklarla değiştir, 🎲 ile şansını dene. Beğenince "Tamam" de!',
    buttons: [{ label: '✓ Tamam, çok yakıştı', act: () => { if (window.innerWidth < 1024) switchMobileTab('room'); else openModal('none'); onboardGo('decor'); }, primary: true }]
  }),
  decor: () => onboardState.replay ? ONBOARD_STEPS.decor_more() : ({
    anim: 'celebrate',
    text: 'Ayy çok yakıştı! 😍 Şimdi odayı canlandıralım. Sana ilk eşyamızı <b>hediye</b> ediyorum: bir masa lambası. Karanlıkta ders çalışılmaz! 💡',
    buttons: [{ label: '💡 Lambayı yak', act: () => { onboardGiftLamp(); onboardGo('decor_more'); }, primary: true }]
  }),
  decor_more: () => ({
    anim: 'talk',
    text: 'İşte böyle! Duvar, perde, bitki, raf… gerisini <b>Arkadaşım › Oda</b> menüsünden altınla alırsın. Pencerendeki havayı da oradan değiştirirsin 🌧️',
    target: window.innerWidth < 1024 ? '#mtab-avatarpet' : null,
    buttons: [{ label: 'Anladım', go: 'pet', primary: true }]
  }),
  pet: () => onboardState.replay && !onboardState.noPet ? ({
    anim: 'talk',
    text: 'Dostumuz <b>' + petNameNow() + '</b> için de aynı yerde bir sekme var. Orada onu besler, sever ve büyütürsün 🐾',
    target: window.innerWidth < 1024 ? '#mtab-avatarpet' : null,
    buttons: [{ label: 'Anladım', go: 'start', primary: true }]
  }) : ({
    anim: 'talk',
    text: 'Masamız biraz yalnız kaldı sanki… Bir dost edinelim mi? 🐾 İlki benden hediye: kedi, köpek, tavşan ya da hamster!',
    buttons: [{ label: '🐾 Dostumu seç', act: () => openBuddy('pets'), primary: true }]
  }),
  pet_done: () => ({
    anim: 'celebrate',
    text: '<b>' + petNameNow() + '</b> artık masamızda! 🥰 Sen çalıştıkça o da büyüyecek. Hiç çalışmadığın günler biraz üzülür ama, ona göre 😉',
    onShow: () => { if (window.innerWidth < 1024) switchMobileTab('room'); else openModal('none'); },
    buttons: [{ label: 'Çok tatlı!', go: 'start', primary: true }]
  }),
  start: () => ({
    anim: 'talk',
    text: 'Son bir şey: çalışmaya <b>Tek Tuşla Başla</b> ile başlarsın. Her 25 dakika odak = 1 oyun bileti 🎟️. Biletle Oyun Salonu\'nda oynarsın, başlayan oyun asla yarıda kesilmez. Hazır mısın?',
    target: window.innerWidth < 1024 ? '#quickStartCard' : '#quickStartCardDesk',
    buttons: [{ label: 'Hazırım! 💪', act: () => onboardFinish(), primary: true }]
  })
};

function onboardGo(stage) {
  onboardState.stage = stage;
  saveOnboard();
  const step = ONBOARD_STEPS[stage] && ONBOARD_STEPS[stage]();
  if (step && step.onShow) step.onShow();
  renderCoach(true);
}

// "?" rehberindeki "Uygulama içinde tarif et": ilk kullanıcı turunu baştan oynatır.
function onboardReplay() {
  if (typeof sessionInProgress === 'function' && sessionInProgress()) { appToast('Önce seansını bitir, sonra birlikte gezelim 🙂'); return; }
  if (onlineHubShown() && typeof closeOnlineHub === 'function') closeOnlineHub();
  if (!onboardActive()) {
    onboardState.replay = true;
    onboardState.cleanedBefore = onboardState.cleaned;
    onboardState.cleaned = [];
  }
  if (window.innerWidth < 1024) switchMobileTab('room'); else openModal('none');
  onboardGo('hello');
  drawRoomScene();
}

function onboardFinish() {
  if (onboardState.replay) {
    onboardState.cleaned = onboardState.cleanedBefore || [];
    delete onboardState.replay; delete onboardState.cleanedBefore;
  }
  onboardState.stage = 'done';
  saveOnboard();
  renderCoach();
  if (typeof playAvatarAnim === 'function') playAvatarAnim('celebrate', { loops: 2 });
  const bubble = document.getElementById('avatarBubbleText');
  if (bubble) bubble.textContent = '"Birlikte harika iş çıkaracağız! İstediğin an Tek Tuşla Başla 📖"';
  setTimeout(() => { if (typeof maybeShowDailyReward === 'function') maybeShowDailyReward(); }, 1200);
}

function onboardSkip() {
  if (onboardState.noPet) { /* the pet screen still offers the free first pet */ }
  if (!onboardState.replay && !roomState.owned.includes('deskItem:lamp')) onboardGiftLamp();
  onboardFinish();
}

function onlineHubShown() {
  const hub = document.getElementById('onlineHub');
  return !!(hub && !hub.classList.contains('hidden'));
}

let coachMinimized = false;

function renderCoach(animate) {
  let el = document.getElementById('coachCard');
  document.querySelectorAll('.coach-target').forEach(n => n.classList.remove('coach-target'));
  document.body.classList.toggle('onboard-cleaning', onboardActive() && onboardState.stage === 'clean');
  if (!onboardActive()) { if (el) el.remove(); return; }
  const step = ONBOARD_STEPS[onboardState.stage] && ONBOARD_STEPS[onboardState.stage]();
  if (!step) { if (el) el.remove(); return; }
  // The room tour waits while the online screen is open (it has its own tour).
  if (onlineHubShown()) { if (el) el.style.display = 'none'; document.body.classList.remove('onboard-cleaning'); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'coachCard';
    document.body.appendChild(el);
  }
  const portrait = typeof avatarPortraitUrl === 'function' && typeof avatarConfig !== 'undefined' ? avatarPortraitUrl(avatarConfig) : '';
  if (animate) coachMinimized = false;
  el.style.display = '';
  el.className = 'coach-card' + (step.compact ? ' is-compact' : '') + (animate ? ' coach-in' : '') + (coachMinimized ? ' is-min' : '');
  el.innerHTML =
    '<button type="button" class="coach-min" data-min="1" aria-label="Küçült">' + (coachMinimized ? '💬' : '▾') + '</button>' +
    '<div class="coach-face" data-min="1">' + (portrait ? '<img src="' + portrait + '" alt="" class="pixelated" />' : '🙂') + '</div>' +
    '<div class="coach-body">' +
      '<div class="coach-name">Çalışma arkadaşın</div>' +
      '<div class="coach-text">' + step.text + '</div>' +
      (step.progress ? '<div class="coach-progress">🧽 ' + step.progress + '</div>' : '') +
      '<div class="coach-btns">' +
        step.buttons.map((b, i) => '<button type="button" data-i="' + i + '" class="' + (b.primary ? 'coach-btn-primary' : 'coach-btn') + '">' + b.label + '</button>').join('') +
        '<button type="button" data-skip="1" class="coach-skip">Turu atla</button>' +
      '</div>' +
    '</div>';
  el.querySelectorAll('[data-i]').forEach(btn => {
    btn.onclick = () => {
      const b = step.buttons[Number(btn.dataset.i)];
      if (b.act) b.act(); else if (b.go) onboardGo(b.go);
    };
  });
  el.querySelector('[data-skip]').onclick = onboardSkip;
  el.querySelectorAll('[data-min]').forEach(b => { b.onclick = () => { coachMinimized = !coachMinimized; renderCoach(); }; });
  if (step.target) { const t = document.querySelector(step.target); if (t) t.classList.add('coach-target'); }
  placeCoachCard(el, coachAvoidRects(step));
  // Layout can still be settling (tab switch, entry animation): check again.
  clearTimeout(renderCoach._t);
  renderCoach._t = setTimeout(() => { const c = document.getElementById('coachCard'); if (c && onboardActive()) placeCoachCard(c, coachAvoidRects(step)); }, 450);
  if (animate && typeof playAvatarAnim === 'function') playAvatarAnim(step.anim || 'talk', { loops: step.anim === 'talk' ? 4 : 2 });
}

// ---------------------------------------------------------------- KEEP TAP TARGETS VISIBLE
// The card must never cover what the user is asked to tap (the dust in the
// bottom-left corner, a highlighted tab or button...).
function coachAvoidRects(step) {
  const rects = [];
  if (step && step.target) {
    const t = document.querySelector(step.target);
    if (t) rects.push(t.getBoundingClientRect());
  }
  if (onboardState.stage === 'clean' && typeof roomScene !== 'undefined' && roomScene.canvas && roomScene.layers) {
    const cr = roomScene.canvas.getBoundingClientRect();
    const sx = cr.width / ROOM_W, sy = cr.height / roomScene.H;
    onboardDirtLeft(roomScene.layers.L).forEach(sp => rects.push({
      left: cr.left + (sp.x - 4) * sx, right: cr.left + (sp.x + sp.w + 4) * sx,
      top: cr.top + (sp.y - 4) * sy, bottom: cr.top + (sp.y + sp.h + 4) * sy
    }));
  }
  return rects;
}

function rectsHit(a, list) {
  return list.filter(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top).length;
}

function placeCoachCard(el, avoid) {
  if (!el || el.classList.contains('is-min')) { if (el) el.classList.remove('at-top'); return; }
  el.classList.remove('at-top');
  if (!avoid.length) return;
  const bottomHits = rectsHit(el.getBoundingClientRect(), avoid);
  if (!bottomHits) return;
  el.classList.add('at-top');
  const topHits = rectsHit(el.getBoundingClientRect(), avoid);
  if (topHits > bottomHits) el.classList.remove('at-top');
  // Still covering something: shrink to the small bubble so everything is tappable.
  if (Math.min(topHits, bottomHits) > 0) { coachMinimized = true; el.classList.add('is-min'); el.classList.remove('at-top'); const b = el.querySelector('.coach-min'); if (b) b.textContent = '💬'; }
}
window.addEventListener('resize', () => { if (onboardActive()) renderCoach(); });

// Opening / closing the online screen pauses / resumes the room tour.
['openOnlineHub', 'closeOnlineHub'].forEach(name => {
  const raw = window[name];
  if (typeof raw !== 'function') return;
  window[name] = function () {
    const r = raw.apply(this, arguments);
    setTimeout(() => { if (onboardActive()) renderCoach(); }, 50);
    return r;
  };
});

// The daily reward waits until the tour is over.
if (typeof window.maybeShowDailyReward === 'function') {
  const _dailyRaw = window.maybeShowDailyReward;
  window.maybeShowDailyReward = function () { if (onboardActive()) return; return _dailyRaw.apply(this, arguments); };
}

// Leaving the avatar tab while dressing moves the tour on.
if (typeof window.switchMobileTab === 'function') { /* defined later in index.html; hooked in onboardStart */ }

function onboardStart() {
  if (typeof roomScene !== 'undefined' && roomScene.canvas && !roomScene.canvas.dataset.onboardTap) {
    roomScene.canvas.dataset.onboardTap = '1';
    roomScene.canvas.addEventListener('click', onboardTap, true);
  }
  if (!onboardActive()) return;
  // Wait until the launch menu / dialogs are gone, then begin.
  const iv = setInterval(() => {
    const lm = document.getElementById('launchMenu');
    const lmOpen = lm && getComputedStyle(lm).display !== 'none' && !lm.classList.contains('hidden');
    const sheetOpen = [...document.querySelectorAll('.app-sheet')].some(s => !s.classList.contains('hidden'));
    if (lmOpen || sheetOpen || onlineHubShown() || document.getElementById('dailyDialog') || document.getElementById('appSplash')) return;
    clearInterval(iv);
    onboardGo(onboardState.stage);
  }, 500);
}

function hookOnboardNav() {
  const raw = window.switchMobileTab;
  if (typeof raw !== 'function' || raw.__onboard) return;
  const wrapped = function (tab) {
    const r = raw.apply(this, arguments);
    if (onboardState.stage === 'dress' && tab === 'avatarpet' && mobileAvatarPetSub === 'avatar') onboardGo('dress_in');
    else if (onboardState.stage === 'dress_in' && tab === 'room') onboardGo('decor');
    return r;
  };
  wrapped.__onboard = true;
  window.switchMobileTab = wrapped;
}

window.addEventListener('load', () => { hookOnboardNav(); checkRoomDust(); setTimeout(onboardStart, 300); });
