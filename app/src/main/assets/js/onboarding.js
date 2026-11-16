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
function onboardDirtSpots(L) {
  if (!L) return [];
  const floorY = Math.min(L.H - 12, L.itemBase - 8);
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
    if (sc && sc.ctx && sc.layers && (onboardState.fresh)) drawOnboardDirt(sc.ctx, sc.layers.L);
  };
}

function onboardTap(e) {
  if (!onboardState.fresh || typeof roomScene === 'undefined' || !roomScene.layers) return;
  const L = roomScene.layers.L;
  const rect = roomScene.canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * ROOM_W;
  const y = (e.clientY - rect.top) / rect.height * roomScene.H;
  const hit = onboardDirtLeft(L).find(s => x >= s.x - 4 && x <= s.x + s.w + 4 && y >= s.y - 4 && y <= s.y + s.h + 4);
  if (!hit) return;
  e.stopImmediatePropagation();
  onboardState.cleaned.push(hit.id);
  onboardState.gold += ONBOARD_DIRT_GOLD;
  saveOnboard();
  if (typeof ecoAddGold === 'function') ecoAddGold(ONBOARD_DIRT_GOLD);
  onboardFx.push({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2, life: 12 });
  if (typeof playSoftChime === 'function') playSoftChime(880, 0.08);
  const left = onboardDirtLeft(L).length;
  appToast((hit.kind === 'box' ? '📦 Koli kaldırıldı' : hit.kind === 'web' ? '🕸️ Örümcek ağı temizlendi' : '🧽 Temizlendi') + ' • +' + ONBOARD_DIRT_GOLD + ' 🪙' + (left ? ' • ' + left + ' kaldı' : ''), 1600);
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
      text: 'Önce şu tozdan kurtulalım. Odada parıldayan yerlere <b>dokun</b>: örümcek ağları, leke, toz, koli… Her temizlik sana biraz altın 🪙 kazandırır!',
      progress: (total - left) + ' / ' + total + ' temizlendi',
      onShow: () => { if (typeof switchMobileTab === 'function' && window.innerWidth < 1024) switchMobileTab('room'); else openModal('none'); },
      buttons: []
    };
  },
  cleaned: () => ({
    anim: 'celebrate',
    text: 'Pırıl pırıl oldu! ✨ Bak, temizlik sana <b>' + onboardState.gold + ' altın</b> kazandırdı. Asıl altın çalışınca gelir ama: her odak dakikası cebine altın koyar.',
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
  decor: () => ({
    anim: 'celebrate',
    text: 'Ayy çok yakıştı! 😍 Şimdi odayı canlandıralım. Sana ilk eşyamızı <b>hediye</b> ediyorum: bir masa lambası. Karanlıkta ders çalışılmaz! 💡',
    buttons: [{ label: '💡 Lambayı yak', act: () => { onboardGiftLamp(); onboardGo('decor_more'); }, primary: true }]
  }),
  decor_more: () => ({
    anim: 'talk',
    text: 'İşte böyle! Duvar, perde, bitki, raf… gerisini <b>Çalışma Arkadaşım › Oda</b> menüsünden altınla alırsın. Hava durumunu ve yağmur sesini de oradan açabilirsin 🌧️',
    target: window.innerWidth < 1024 ? '#mtab-avatarpet' : null,
    buttons: [{ label: 'Anladım', go: 'pet', primary: true }]
  }),
  pet: () => ({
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

function onboardFinish() {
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
  if (!roomState.owned.includes('deskItem:lamp')) onboardGiftLamp();
  onboardFinish();
}

function renderCoach(animate) {
  let el = document.getElementById('coachCard');
  document.querySelectorAll('.coach-target').forEach(n => n.classList.remove('coach-target'));
  if (!onboardActive()) { if (el) el.remove(); return; }
  const step = ONBOARD_STEPS[onboardState.stage] && ONBOARD_STEPS[onboardState.stage]();
  if (!step) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'coachCard';
    document.body.appendChild(el);
  }
  const portrait = typeof avatarPortraitUrl === 'function' && typeof avatarConfig !== 'undefined' ? avatarPortraitUrl(avatarConfig) : '';
  el.className = 'coach-card' + (step.compact ? ' is-compact' : '') + (animate ? ' coach-in' : '');
  el.innerHTML =
    '<div class="coach-face">' + (portrait ? '<img src="' + portrait + '" alt="" class="pixelated" />' : '🙂') + '</div>' +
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
  if (step.target) { const t = document.querySelector(step.target); if (t) t.classList.add('coach-target'); }
  if (animate && typeof playAvatarAnim === 'function') playAvatarAnim(step.anim || 'talk', { loops: step.anim === 'talk' ? 4 : 2 });
}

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
    if (lmOpen || sheetOpen || document.getElementById('dailyDialog') || document.getElementById('appSplash')) return;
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

window.addEventListener('load', () => { hookOnboardNav(); setTimeout(onboardStart, 300); });
