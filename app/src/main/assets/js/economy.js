// =========================================================================
// EKONOMİ: altın + elmas, 7 enderlikte sandık, saatlik sandık düşmesi,
// 7 günlük giriş ödülü, mağaza, reklamsızlık süresi, pet pasifleri ve
// kodla açılan geliştirici modu.
// =========================================================================
const ECO_KEY = 'studyWithMe_economy_v2';
const ECO_DEV_CODE = '1111';
const ECO_DEV_BALANCE = 999999999;
const CHEST_INTERVAL_MIN = 60;
const CHEST_FRAMES = 4;

// weight = saatlik düşme ağırlığı; special = pet/skin/cins çıkma şansı.
const CHEST_TIERS = [
  { id: 'wood', tier: 1, name: 'Ahşap Sandık', rarity: 'Sıradan', color: '#c08a55', weight: 52, gold: [60, 120], gemChance: 0.05, gems: [1, 1], special: 0.001, price: 3 },
  { id: 'notebook', tier: 2, name: 'Defter Sandığı', rarity: 'Yaygın', color: '#5fae62', weight: 26, gold: [120, 220], gemChance: 0.12, gems: [1, 2], special: 0.002, price: 6 },
  { id: 'library', tier: 3, name: 'Kütüphane Sandığı', rarity: 'Nadir', color: '#4f8fe0', weight: 13, gold: [250, 400], gemChance: 0.25, gems: [1, 3], special: 0.005, price: 12 },
  { id: 'lab', tier: 4, name: 'Laboratuvar Sandığı', rarity: 'Çok Nadir', color: '#a35fe0', weight: 6, gold: [450, 750], gemChance: 0.45, gems: [2, 5], special: 0.012, price: 25 },
  { id: 'observatory', tier: 5, name: 'Gözlemevi Sandığı', rarity: 'Destansı', color: '#e0559f', weight: 2.2, gold: [900, 1500], gemChance: 0.7, gems: [4, 10], special: 0.03, price: 50 },
  { id: 'golden', tier: 6, name: 'Altın Kürsü Sandığı', rarity: 'Efsanevi', color: '#f2c230', weight: 0.7, gold: [2000, 3500], gemChance: 1, gems: [10, 20], special: 0.08, price: 120 },
  { id: 'cosmic', tier: 7, name: 'Kozmik Sandık', rarity: 'Mistik', color: '#7fe3f2', weight: 0.1, gold: [5000, 8000], gemChance: 1, gems: [25, 50], special: 0.25, price: null }
];

// 7. gün ödülü 5. enderlikteki sandıktır.
const DAILY_REWARDS = [
  { day: 1, gold: 100 },
  { day: 2, gold: 200 },
  { day: 3, gold: 350, gems: 1 },
  { day: 4, chest: 'notebook' },
  { day: 5, gold: 800, gems: 3 },
  { day: 6, chest: 'lab' },
  { day: 7, chest: 'observatory' }
];

const AD_FREE_OFFERS = [
  { hours: 1, price: 5 },
  { hours: 3, price: 12 }
];

// Yalnızca aktif evcil hayvanın özelliği çalışır.
const PET_META = {
  cat: { price: 0, passive: 'Odak altını +%5', goldPct: 5 },
  hamster: { price: 2500, passive: 'Her tamamlanan seansta +25 altın', sessionGold: 25 },
  bunny: { price: 3000, passive: 'Sandıktan elmas çıkma şansı +%5', gemChance: 0.05 },
  dog: { price: 4000, passive: 'Sandık %5 daha erken düşer', chestFaster: 0.05 },
  penguin: { price: 5000, passive: 'Günün ilk seansında +50 altın', firstSessionGold: 50 },
  fox: { price: 6000, passive: 'Sandık altını +%10', chestGoldPct: 10 },
  turtle: { price: 7000, passive: '%5 ihtimalle ikinci sandık düşer', doubleDrop: 0.05 },
  panda: { price: 9000, passive: 'Başarım altını +%10', achGoldPct: 10 },
  owl: { price: 12000, passive: 'Evcil hayvan XP’si +%20', xpPct: 20 },
  dragon: { price: 25000, passive: 'Ender sandık düşme şansı +%25', rareLuck: 0.25 }
};

// Her türün en az 5 cinsi var; ilk cins ücretsizdir.
const PET_BREEDS = {
  cat: [
    { id: 'tekir', name: 'Tekir', price: 0, P: {} },
    { id: 'van', name: 'Van Kedisi', price: 1500, P: { m: '#f6f1e6', l: '#ffffff', st: '#d9a066' } },
    { id: 'ankara', name: 'Ankara Kedisi', price: 1800, P: { m: '#fbfaf5', l: '#ffffff', st: '#e4dfd2' } },
    { id: 'siyam', name: 'Siyam', price: 2200, P: { m: '#e6d3b5', l: '#f6ecd9', st: '#5a4030' } },
    { id: 'kara', name: 'Kara Kedi', price: 2600, P: { m: '#34303a', l: '#57505f', st: '#1f1c24' } }
  ],
  dog: [
    { id: 'melez', name: 'Sokak Melezi', price: 0, P: {} },
    { id: 'kangal', name: 'Kangal', price: 1500, P: { m: '#d9c29a', l: '#f3e7cf', ear: '#3a2e28' } },
    { id: 'golden', name: 'Golden', price: 1800, P: { m: '#e3ad5c', l: '#f8e2b5', ear: '#c28a3d' } },
    { id: 'husky', name: 'Husky', price: 2200, P: { m: '#8f99a8', l: '#f4f6f8', ear: '#4e5663' } },
    { id: 'dalmacyali', name: 'Dalmaçyalı', price: 2600, P: { m: '#f2f0ea', l: '#ffffff', ear: '#26242a' } }
  ],
  fox: [
    { id: 'kizil', name: 'Kızıl Tilki', price: 0, P: {} },
    { id: 'kutup', name: 'Kutup Tilkisi', price: 1500, P: { m: '#eef2f6', l: '#ffffff', st: '#c7d0da' } },
    { id: 'col', name: 'Çöl Tilkisi', price: 1800, P: { m: '#e8c98f', l: '#fbf1d9', st: '#c9a561' } },
    { id: 'gumus', name: 'Gümüş Tilki', price: 2200, P: { m: '#6a6f7a', l: '#d8dbe0', st: '#454952' } },
    { id: 'kor', name: 'Kor Tilki', price: 2600, P: { m: '#b8341f', l: '#ffd9b8', st: '#7f2012' } }
  ],
  panda: [
    { id: 'dev', name: 'Dev Panda', price: 0, P: {} },
    { id: 'kizil_panda', name: 'Kızıl Panda', price: 1800, P: { m: '#c9602e', l: '#f6e0c8', a: '#4a2415' } },
    { id: 'kahve', name: 'Kahverengi Panda', price: 2200, P: { m: '#d9c3a6', l: '#f3e7d6', a: '#5f4128' } },
    { id: 'gece', name: 'Gece Pandası', price: 2600, P: { m: '#4a4f63', l: '#737a91', a: '#191b24' } },
    { id: 'kiraz', name: 'Kiraz Pandası', price: 3000, P: { m: '#fbdbe2', l: '#fff3f6', a: '#8c3550' } }
  ],
  bunny: [
    { id: 'ada', name: 'Ada Tavşanı', price: 0, P: {} },
    { id: 'lop', name: 'Lop Tavşan', price: 1500, P: { m: '#c9a27a', l: '#f2e2cc', a: '#e79aa8' } },
    { id: 'hollanda', name: 'Hollanda Tavşanı', price: 1800, P: { m: '#4f4a52', l: '#f6f4ef', a: '#f4a3b4' } },
    { id: 'angora', name: 'Angora', price: 2200, P: { m: '#fbf8f2', l: '#ffffff', a: '#f7c0cc' } },
    { id: 'tarcin', name: 'Tarçın Tavşan', price: 2600, P: { m: '#a9663a', l: '#e8c7a4', a: '#f0a08f' } }
  ],
  owl: [
    { id: 'bilge', name: 'Bilge Baykuş', price: 0, P: {} },
    { id: 'kar', name: 'Kar Baykuşu', price: 1800, P: { m: '#eef0f2', l: '#ffffff', st: '#aab2bc', iris: '#f7d24a' } },
    { id: 'pece', name: 'Peçeli Baykuş', price: 2200, P: { m: '#c79a63', l: '#fbf1dd', st: '#8f6a3e', iris: '#2b1f1a' } },
    { id: 'puhu', name: 'Puhu', price: 2600, P: { m: '#5e4632', l: '#c9ae88', st: '#3d2c1f', iris: '#f28a2a' } },
    { id: 'gece_b', name: 'Gece Baykuşu', price: 3000, P: { m: '#3a3f5c', l: '#8a90b0', st: '#252840', iris: '#7fe3f2' } }
  ],
  penguin: [
    { id: 'imparator', name: 'İmparator', price: 0, P: {} },
    { id: 'kral', name: 'Kral Penguen', price: 1800, P: { m: '#3b4250', l: '#fbf3dc', a: '#f28a1e' } },
    { id: 'adelie', name: 'Adelie', price: 2200, P: { m: '#1e2129', l: '#ffffff', a: '#d94f3d' } },
    { id: 'mavi', name: 'Mavi Penguen', price: 2600, P: { m: '#4c7fb8', l: '#eaf3fb', a: '#f4c04c' } },
    { id: 'kaya', name: 'Kaya Tırmanıcı', price: 3000, P: { m: '#57505a', l: '#f2efe8', a: '#e8482c' } }
  ],
  dragon: [
    { id: 'orman', name: 'Orman Ejderi', price: 0, P: {} },
    { id: 'ates', name: 'Ateş Ejderi', price: 4000, P: { m: '#d9482c', l: '#fbd98a', wing: '#8f2412', st: '#a33218' } },
    { id: 'buz', name: 'Buz Ejderi', price: 4500, P: { m: '#7cc6ec', l: '#e8f7ff', wing: '#3f86c4', st: '#4f9fd0' } },
    { id: 'golge', name: 'Gölge Ejderi', price: 5000, P: { m: '#453a5e', l: '#a79ac9', wing: '#7a2f8f', st: '#2e2642' } },
    { id: 'altin_e', name: 'Altın Ejder', price: 6000, P: { m: '#e8b92f', l: '#fff0b5', wing: '#c47a16', st: '#b98a14' } }
  ],
  hamster: [
    { id: 'suriye', name: 'Suriye Hamsterı', price: 0, P: {} },
    { id: 'cuce', name: 'Cüce Hamster', price: 1200, P: { m: '#b9b4ab', l: '#f7f4ee', a: '#f4a9b8' } },
    { id: 'roborovski', name: 'Roborovski', price: 1500, P: { m: '#dcbf90', l: '#ffffff', a: '#f4a9b8' } },
    { id: 'kis', name: 'Kış Beyazı', price: 1800, P: { m: '#f3f1ec', l: '#ffffff', a: '#f7c0cc' } },
    { id: 'cin', name: 'Çin Hamsterı', price: 2200, P: { m: '#7d6450', l: '#e0ccb2', a: '#ec9aa8' } }
  ],
  turtle: [
    { id: 'kara_k', name: 'Kara Kaplumbağası', price: 0, P: {} },
    { id: 'deniz', name: 'Deniz Kaplumbağası', price: 1500, P: { m: '#7fc9b0', shell: '#3a8a78', rim: '#bfe3c9' } },
    { id: 'yildiz', name: 'Yıldızlı', price: 1800, P: { m: '#c9c07a', shell: '#37322a', rim: '#e8d24a' } },
    { id: 'kirmizi', name: 'Kırmızı Yanaklı', price: 2200, P: { m: '#88b35a', shell: '#4a6b3a', rim: '#d9482c' } },
    { id: 'antik', name: 'Antik Kaplumbağa', price: 2600, P: { m: '#a39a86', shell: '#6e6452', rim: '#d0c4a6' } }
  ]
};

let userCoins = 0;
let userGems = 0;
const ecoState = {
  chests: {},            // tier id -> dropped/bought, unopened
  pendingDrops: [],      // tier ids still lying in the room, waiting for a tap
  focusSinceChest: 0,    // focused minutes toward the next hourly chest
  adFreeUntil: 0,
  daily: { streak: 0, lastClaim: null },
  studyDay: null,
  studyMinToday: 0,
  firstSessionDay: null,
  dev: false,
  realGold: 0,
  realGems: 0
};

function ecoLoad() {
  try {
    const s = JSON.parse(localStorage.getItem(ECO_KEY) || 'null');
    if (!s) return;
    Object.assign(ecoState, s.state || {});
    userCoins = s.gold || 0;
    userGems = s.gems || 0;
  } catch (e) {}
}

function ecoSave() {
  try { localStorage.setItem(ECO_KEY, JSON.stringify({ gold: userCoins, gems: userGems, state: ecoState })); } catch (e) {}
}

function ecoTodayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function ecoYesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function ecoRand(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function ecoFmt(n) { return Number(n).toLocaleString('tr-TR'); }
function ecoDevActive() { return !!ecoState.dev; }
function chestTier(id) { return CHEST_TIERS.find(t => t.id === id) || CHEST_TIERS[0]; }
function chestFrameUrl(id, frame) { return 'chests/' + id + '_' + frame + '.png'; }

function ecoActivePetMeta() {
  const id = typeof petState !== 'undefined' ? petState.activeSpecies : 'cat';
  return PET_META[id] || {};
}

// ---------------------------------------------------------------- BALANCES
function updateCoinDisplays() {
  if (ecoState.dev) { userCoins = ECO_DEV_BALANCE; userGems = ECO_DEV_BALANCE; }
  const gold = ecoState.dev ? '∞' : ecoFmt(userCoins);
  const gems = ecoState.dev ? '∞' : ecoFmt(userGems);
  document.querySelectorAll('[data-eco="gold"]').forEach(el => { el.textContent = gold; });
  document.querySelectorAll('[data-eco="gems"]').forEach(el => { el.textContent = gems; });
  const count = Object.values(ecoState.chests).reduce((a, b) => a + b, 0);
  const badge = document.getElementById('shopChestBadge');
  if (badge) {
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
  }
  ecoSave();
}

function ecoAddGold(n) {
  if (!ecoState.dev) userCoins += Math.round(n);
  updateCoinDisplays();
}

function ecoAddGems(n) {
  if (!ecoState.dev) userGems += n;
  updateCoinDisplays();
}

function ecoAchievementGold(reward) {
  const pct = ecoActivePetMeta().achGoldPct || 0;
  return Math.round(reward * (1 + pct / 100));
}

// ---------------------------------------------------------------- STUDY TIME
function ecoRollDay() {
  const today = ecoTodayISO();
  if (ecoState.studyDay !== today) { ecoState.studyDay = today; ecoState.studyMinToday = 0; }
}

function ecoStudyMinutesToday() {
  ecoRollDay();
  return ecoState.studyMinToday;
}

// Sayaç çalışma evresindeyken her odak dakikası bir kez çağrılır.
function ecoOnFocusMinute() {
  ecoRollDay();
  ecoState.studyMinToday++;
  const meta = ecoActivePetMeta();
  ecoAddGold(2 * (1 + (meta.goldPct || 0) / 100));
  ecoState.focusSinceChest++;
  const need = Math.round(CHEST_INTERVAL_MIN * (1 - (meta.chestFaster || 0)));
  if (ecoState.focusSinceChest >= need) {
    ecoState.focusSinceChest = 0;
    ecoDropChest();
    if (meta.doubleDrop && Math.random() < meta.doubleDrop) ecoDropChest();
  }
  ecoSave();
  renderStoreIfOpen();
}

function ecoOnSessionComplete() {
  const meta = ecoActivePetMeta();
  if (meta.sessionGold) ecoAddGold(meta.sessionGold);
  const today = ecoTodayISO();
  if (ecoState.firstSessionDay !== today) {
    ecoState.firstSessionDay = today;
    if (meta.firstSessionGold) ecoAddGold(meta.firstSessionGold);
  }
  ecoSave();
}

// ---------------------------------------------------------------- CHEST DROPS
function rollDropTier() {
  const luck = 1 + (ecoActivePetMeta().rareLuck || 0);
  // Ejderin şansı yalnızca 3. enderlik ve üstünün ağırlığını artırır.
  const weights = CHEST_TIERS.map(t => t.weight * (t.tier >= 3 ? luck : 1));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return CHEST_TIERS[i];
  }
  return CHEST_TIERS[0];
}

function ecoDropChest(forcedId) {
  const tier = forcedId ? chestTier(forcedId) : rollDropTier();
  ecoState.pendingDrops.push(tier.id);
  ecoState.chests[tier.id] = (ecoState.chests[tier.id] || 0) + 1;
  updateCoinDisplays();
  showRoomChestDrop();
  if (typeof playSoftChime === 'function') playSoftChime(523.25, 0.2);
  return tier;
}

// Odada duran sandık: düşer, zıplar, dokununca açılır.
function showRoomChestDrop() {
  const host = document.getElementById('roomChestDrop');
  if (!host) return;
  const id = ecoState.pendingDrops[0];
  if (!id) { host.classList.add('hidden'); host.innerHTML = ''; return; }
  if (host.dataset.chest === id && !host.classList.contains('hidden')) return;
  host.dataset.chest = id;
  const tier = chestTier(id);
  host.classList.remove('hidden');
  host.innerHTML = '<button type="button" onclick="openRoomChestDrop()" class="chest-drop-btn" style="--chest-glow:' + tier.color + '" aria-label="' + tier.name + ' aç">' +
    '<img src="' + chestFrameUrl(id, 0) + '" alt="' + tier.name + '" class="pixelated" />' +
    '</button>';
}

function openRoomChestDrop() {
  const id = ecoState.pendingDrops.shift();
  ecoSave();
  const host = document.getElementById('roomChestDrop');
  if (host) { host.classList.add('hidden'); host.innerHTML = ''; host.dataset.chest = ''; }
  if (id) openChest(id);
}

// ---------------------------------------------------------------- CHEST CONTENTS
function ecoUnlockCandidates() {
  if (typeof petState === 'undefined') return [];
  const out = [];
  Object.keys(PET_META).forEach(sp => {
    if (!petState.ownedPets.includes(sp)) { out.push({ kind: 'pet', sp }); return; }
    const d = petState.petsData[sp];
    PET_SKIN_THEMES.forEach(sk => { if (!d.ownedSkins.includes(sk.id)) out.push({ kind: 'skin', sp, skin: sk.id }); });
    (PET_BREEDS[sp] || []).forEach(b => { if (!d.ownedBreeds.includes(b.id)) out.push({ kind: 'breed', sp, breed: b.id }); });
  });
  return out;
}

function ecoGrantSpecial(tier) {
  const all = ecoUnlockCandidates();
  if (!all.length) return null;
  const pets = all.filter(c => c.kind === 'pet');
  const others = all.filter(c => c.kind !== 'pet');
  const pool = pets.length && (Math.random() < 0.35 || !others.length) ? pets : others;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const sp = PET_SPECIES.find(s => s.id === pick.sp);
  const d = petState.petsData[pick.sp];
  if (pick.kind === 'pet') {
    petState.ownedPets.push(pick.sp);
    savePetState();
    return { icon: sp.icon, label: 'Yeni evcil hayvan: ' + sp.name };
  }
  if (pick.kind === 'skin') {
    d.ownedSkins.push(pick.skin);
    savePetState();
    const sk = PET_SKIN_THEMES.find(s => s.id === pick.skin);
    return { icon: '🎨', label: sp.name + ' skini: ' + sk.name.replace(/^\d+\.\s*/, '') };
  }
  d.ownedBreeds.push(pick.breed);
  savePetState();
  const br = PET_BREEDS[pick.sp].find(b => b.id === pick.breed);
  return { icon: sp.icon, label: sp.name + ' cinsi: ' + br.name };
}

function rollChestContents(tier) {
  const meta = ecoActivePetMeta();
  const items = [];
  const gold = Math.round(ecoRand(tier.gold[0], tier.gold[1]) * (1 + (meta.chestGoldPct || 0) / 100));
  ecoAddGold(gold);
  items.push({ icon: '🪙', label: ecoFmt(gold) + ' altın' });
  if (Math.random() < Math.min(1, tier.gemChance + (meta.gemChance || 0))) {
    const gems = ecoRand(tier.gems[0], tier.gems[1]);
    ecoAddGems(gems);
    items.push({ icon: '💎', label: gems + ' elmas' });
  }
  if (Math.random() < tier.special || ecoState.devForceSpecial) {
    const sp = ecoGrantSpecial(tier);
    if (sp) items.push({ ...sp, special: true });
  }
  return items;
}

// ---------------------------------------------------------------- CHEST OPENING
let chestOpenTimer = null;

// Removes one chest from inventory (if present) and starts the opening scene.
function openChest(id) {
  const tier = chestTier(id);
  if (ecoState.chests[id] > 0) ecoState.chests[id]--;
  const pIdx = ecoState.pendingDrops.indexOf(id);
  if (pIdx >= 0) {
    ecoState.pendingDrops.splice(pIdx, 1);
    const host = document.getElementById('roomChestDrop');
    if (host) host.dataset.chest = '';
    showRoomChestDrop();
  }
  updateCoinDisplays();
  renderChestScene(tier);
}

function renderChestScene(tier) {
  let ov = document.getElementById('chestOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'chestOverlay';
    document.body.appendChild(ov);
  }
  clearInterval(chestOpenTimer);
  ov.style.setProperty('--chest-glow', tier.color);
  ov.className = 'chest-overlay';
  ov.innerHTML =
    '<div class="chest-rays"></div>' +
    '<div class="chest-title" style="color:' + tier.color + '">' + tier.rarity + '</div>' +
    '<div class="chest-name">' + tier.name + '</div>' +
    '<button type="button" id="chestSpriteBtn" class="chest-sprite-btn chest-idle" aria-label="Sandığı aç">' +
      '<img id="chestSprite" src="' + chestFrameUrl(tier.id, 0) + '" alt="' + tier.name + '" class="pixelated" />' +
    '</button>' +
    '<div id="chestLoot" class="chest-loot"><div class="chest-hint">Açmak için dokun</div></div>';
  for (let f = 1; f < CHEST_FRAMES; f++) { const im = new Image(); im.src = chestFrameUrl(tier.id, f); }
  document.getElementById('chestSpriteBtn').onclick = () => playChestOpening(tier);
}

// Kareler arka arkaya oynar: kapalı → aralık → yarı açık → tam açık.
function playChestOpening(tier) {
  const btn = document.getElementById('chestSpriteBtn');
  const img = document.getElementById('chestSprite');
  const ov = document.getElementById('chestOverlay');
  if (!btn || !img) return;
  btn.onclick = null;
  btn.classList.remove('chest-idle');
  btn.classList.add('chest-shake');
  document.getElementById('chestLoot').innerHTML = '';
  if (typeof playSoftChime === 'function') playSoftChime(392, 0.12);
  setTimeout(() => {
    btn.classList.remove('chest-shake');
    let frame = 0;
    chestOpenTimer = setInterval(() => {
      frame++;
      img.src = chestFrameUrl(tier.id, frame);
      if (typeof playSoftChime === 'function') playSoftChime(440 + frame * 110, 0.1);
      if (frame >= CHEST_FRAMES - 1) {
        clearInterval(chestOpenTimer);
        ov.classList.add('chest-open');
        showChestLoot(rollChestContents(tier));
      }
    }, 130);
  }, 620);
}

function showChestLoot(items) {
  const loot = document.getElementById('chestLoot');
  if (!loot) return;
  loot.innerHTML = items.map((it, i) =>
    '<div class="chest-item' + (it.special ? ' chest-item-special' : '') + '" style="animation-delay:' + (i * 180) + 'ms">' +
    '<span class="chest-item-icon">' + it.icon + '</span><span>' + escapeHtml(it.label) + '</span></div>').join('') +
    '<button type="button" onclick="closeChestScene()" class="chest-close">Tamam</button>';
  if (typeof playSoftChime === 'function') setTimeout(() => playSoftChime(880, 0.25), 150);
}

function closeChestScene() {
  const ov = document.getElementById('chestOverlay');
  if (ov) ov.remove();
  renderStoreIfOpen();
  const pets = document.getElementById('modalPets');
  if (pets && !pets.classList.contains('hidden') && typeof renderPetsModal === 'function') renderPetsModal();
}

// ---------------------------------------------------------------- DAILY LOGIN
function dailyStatus() {
  const d = ecoState.daily;
  const today = ecoTodayISO();
  const claimedToday = d.lastClaim === today;
  const continuing = d.lastClaim === ecoYesterdayISO();
  // Bir gün kaçırılırsa seri 1. günden başlar.
  const doneInCycle = claimedToday || continuing ? d.streak : 0;
  const nextDay = claimedToday ? null : (doneInCycle % 7) + 1;
  return { claimedToday, doneInCycle, nextDay };
}

function dailyRewardLabel(r) {
  if (r.chest) return chestTier(r.chest).name;
  return ecoFmt(r.gold) + ' altın' + (r.gems ? ' + ' + r.gems + ' elmas' : '');
}

function dailyRewardsHtml() {
  const st = dailyStatus();
  const cycleDone = st.claimedToday ? ((st.doneInCycle - 1) % 7) + 1 : st.nextDay - 1;
  const cells = DAILY_REWARDS.map(r => {
    const done = r.day <= cycleDone;
    const isNext = r.day === st.nextDay;
    const art = r.chest
      ? '<img src="' + chestFrameUrl(r.chest, 0) + '" alt="" class="pixelated daily-chest" />'
      : '<span class="text-lg leading-none">' + (r.gems ? '💎' : '🪙') + '</span>';
    return '<div class="daily-cell' + (done ? ' daily-done' : '') + (isNext ? ' daily-next' : '') + (r.day === 7 ? ' daily-seven' : '') + '">' +
      '<div class="text-[9px] font-extrabold text-warm-300">' + r.day + '. Gün</div>' + art +
      '<div class="text-[8px] leading-tight text-warm-200 text-center">' + dailyRewardLabel(r) + '</div>' +
      (done ? '<div class="daily-check">✓</div>' : '') + '</div>';
  }).join('');
  const action = st.nextDay
    ? '<button type="button" onclick="claimDailyReward()" class="w-full py-2 rounded-xl bg-sage-600 hover:bg-sage-500 text-white text-xs font-extrabold">🎁 ' + st.nextDay + '. Gün Ödülünü Al</button>'
    : '<div class="text-center text-[11px] font-bold text-sage-300 py-1">Bugünün ödülü alındı. Yarın yine gel!</div>';
  return '<div class="daily-grid">' + cells + '</div>' + action;
}

function claimDailyReward() {
  const st = dailyStatus();
  if (!st.nextDay) return;
  const reward = DAILY_REWARDS[st.nextDay - 1];
  ecoState.daily.streak = st.doneInCycle + 1;
  ecoState.daily.lastClaim = ecoTodayISO();
  closeDailyDialog();
  if (reward.chest) {
    openChestGift(reward.chest);
  } else {
    if (reward.gold) ecoAddGold(reward.gold);
    if (reward.gems) ecoAddGems(reward.gems);
    if (typeof playSoftChime === 'function') playSoftChime(783.99, 0.2);
  }
  ecoSave();
  renderStoreIfOpen();
}

function openChestGift(id) {
  renderChestScene(chestTier(id));
}

function maybeShowDailyReward() {
  if (document.getElementById('chestOverlay')) return;
  if (dailyStatus().claimedToday) return;
  showDailyDialog();
}

function showDailyDialog() {
  let dlg = document.getElementById('dailyDialog');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'dailyDialog';
    dlg.className = 'fixed inset-0 z-[85] bg-warm-950/85 backdrop-blur-sm flex items-center justify-center p-3';
    document.body.appendChild(dlg);
  }
  dlg.innerHTML =
    '<div class="w-full max-w-sm rounded-2xl border border-warm-700 bg-warm-900 shadow-2xl p-3 flex flex-col gap-2">' +
      '<div class="flex items-center justify-between gap-2"><div class="text-sm font-extrabold text-white">🎁 Günlük Giriş Ödülü</div>' +
      '<button type="button" onclick="closeDailyDialog()" class="w-7 h-7 rounded-lg bg-warm-800 text-warm-300 text-xs font-bold">✕</button></div>' +
      dailyRewardsHtml() +
    '</div>';
}

function closeDailyDialog() {
  const dlg = document.getElementById('dailyDialog');
  if (dlg) dlg.remove();
}

// ---------------------------------------------------------------- STORE
function adFreeActive() {
  return ecoState.adFreeUntil > Date.now();
}

function buyChest(id) {
  const tier = chestTier(id);
  if (tier.price === null || userGems < tier.price) return;
  if (!ecoState.dev) userGems -= tier.price;
  updateCoinDisplays();
  renderChestScene(tier);
}

function buyAdFree(hours) {
  const offer = AD_FREE_OFFERS.find(o => o.hours === hours);
  if (!offer || userGems < offer.price) return;
  if (!ecoState.dev) userGems -= offer.price;
  ecoState.adFreeUntil = Math.max(Date.now(), ecoState.adFreeUntil) + hours * 3600000;
  updateCoinDisplays();
  renderStoreModal();
}

function renderStoreIfOpen() {
  const m = document.getElementById('modalStore');
  if (m && !m.classList.contains('hidden')) renderStoreModal();
}

function renderStoreModal() {
  updateCoinDisplays();
  const body = document.getElementById('storeBody');
  if (!body) return;
  const owned = CHEST_TIERS.filter(t => ecoState.chests[t.id] > 0);
  const inv = owned.length
    ? owned.map(t =>
      '<button type="button" onclick="openChest(\'' + t.id + '\')" class="store-chest" style="--chest-glow:' + t.color + '">' +
        '<span class="store-chest-count">×' + ecoState.chests[t.id] + '</span>' +
        '<img src="' + chestFrameUrl(t.id, 0) + '" alt="" class="pixelated" />' +
        '<span class="text-[10px] font-extrabold text-white leading-tight">' + t.name + '</span>' +
        '<span class="text-[10px] font-bold text-sage-300">Aç</span></button>').join('')
    : '<div class="col-span-full text-[11px] text-warm-400 px-1">Henüz sandığın yok. Her 1 saatlik odakta bir sandık düşer.</div>';
  const need = Math.round(CHEST_INTERVAL_MIN * (1 - (ecoActivePetMeta().chestFaster || 0)));
  const pct = Math.min(100, Math.round(ecoState.focusSinceChest / need * 100));
  const totalWeight = CHEST_TIERS.reduce((a, t) => a + t.weight, 0);
  const shop = CHEST_TIERS.filter(t => t.price !== null).map(t => {
    const can = userGems >= t.price;
    return '<button type="button" onclick="buyChest(\'' + t.id + '\')"' + (can ? '' : ' disabled') + ' class="store-chest' + (can ? '' : ' store-cant') + '" style="--chest-glow:' + t.color + '">' +
      '<img src="' + chestFrameUrl(t.id, 0) + '" alt="" class="pixelated" />' +
      '<span class="text-[10px] font-extrabold text-white leading-tight">' + t.name + '</span>' +
      '<span class="text-[9px] font-bold" style="color:' + t.color + '">' + t.rarity + '</span>' +
      '<span class="text-[11px] font-extrabold text-sky-300">💎 ' + t.price + '</span></button>';
  }).join('');
  const adLeft = adFreeActive() ? Math.ceil((ecoState.adFreeUntil - Date.now()) / 60000) : 0;
  const ads = AD_FREE_OFFERS.map(o => {
    const can = userGems >= o.price;
    return '<button type="button" onclick="buyAdFree(' + o.hours + ')"' + (can ? '' : ' disabled') + ' class="flex-1 py-2 rounded-xl border border-warm-700 bg-warm-950 text-xs font-extrabold text-white' + (can ? '' : ' store-cant') + '">🚫 ' + o.hours + ' Saat<br><span class="text-sky-300">💎 ' + o.price + '</span></button>';
  }).join('');
  const odds = CHEST_TIERS.map(t => '<span style="color:' + t.color + '">' + t.rarity + ' %' + (t.weight / totalWeight * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + '</span>').join(' • ');
  body.innerHTML =
    '<section class="store-section"><h3 class="store-h">🎁 Günlük Giriş Ödülü</h3>' + dailyRewardsHtml() + '</section>' +
    '<section class="store-section"><h3 class="store-h">🧰 Sandıklarım</h3>' +
      '<div class="text-[10px] text-warm-300 mb-1">Sıradaki sandık: ' + ecoState.focusSinceChest + ' / ' + need + ' dk odak</div>' +
      '<div class="h-1.5 rounded-full bg-warm-800 overflow-hidden mb-2"><div class="h-full bg-terracotta-500" style="width:' + pct + '%"></div></div>' +
      '<div class="store-grid">' + inv + '</div>' +
      '<div class="text-[9px] text-warm-400 mt-2 leading-relaxed">' + odds + '</div></section>' +
    '<section class="store-section"><h3 class="store-h">💎 Elmasla Sandık Al</h3><div class="store-grid">' + shop + '</div></section>' +
    '<section class="store-section"><h3 class="store-h">🚫 Reklamsızlık' + (adLeft ? ' <span class="text-sage-300 font-bold">• ' + adLeft + ' dk kaldı</span>' : '') + '</h3><div class="flex gap-2">' + ads + '</div></section>';
}

// ---------------------------------------------------------------- PETS
function isPetOwned(id) {
  return ecoState.dev || (typeof petState !== 'undefined' && petState.ownedPets.includes(id));
}

function buyPet(id) {
  const meta = PET_META[id];
  if (!meta || isPetOwned(id) || userCoins < meta.price) return;
  if (!ecoState.dev) userCoins -= meta.price;
  petState.ownedPets.push(id);
  petState.activeSpecies = id;
  savePetState();
  updateCoinDisplays();
  if (typeof syncPetToWidget === 'function') syncPetToWidget();
  renderPetsModal();
}

function buyOrEquipBreed(breedId) {
  const sp = petState.activeSpecies;
  const d = petState.petsData[sp];
  const br = (PET_BREEDS[sp] || []).find(b => b.id === breedId);
  if (!br) return;
  if (!d.ownedBreeds.includes(breedId) && !ecoState.dev) {
    if (userCoins < br.price) return;
    userCoins -= br.price;
    d.ownedBreeds.push(breedId);
  } else if (!d.ownedBreeds.includes(breedId)) {
    d.ownedBreeds.push(breedId);
  }
  d.breed = breedId;
  savePetState();
  updateCoinDisplays();
  if (typeof syncPetToWidget === 'function') syncPetToWidget();
  renderPetsModal();
}

// ---------------------------------------------------------------- DEVELOPER MODE
function submitDevCode() {
  const inp = document.getElementById('devCodeInput');
  const msg = document.getElementById('devCodeMsg');
  if (!inp) return;
  if (inp.value.trim() !== ECO_DEV_CODE) {
    inp.value = '';
    if (msg) msg.textContent = 'Kod hatalı.';
    return;
  }
  inp.value = '';
  if (msg) msg.textContent = '';
  ecoState.realGold = userCoins;
  ecoState.realGems = userGems;
  ecoState.dev = true;
  updateCoinDisplays();
  renderDevPanel();
}

function exitDevMode() {
  if (ecoState.testerAuto) { ecoState.testerOptOut = true; ecoState.testerAuto = false; }
  ecoState.dev = false;
  ecoState.devForceSpecial = false;
  userCoins = ecoState.realGold;
  userGems = ecoState.realGems;
  if (typeof petState !== 'undefined' && !petState.ownedPets.includes(petState.activeSpecies)) {
    petState.activeSpecies = petState.ownedPets[0];
    savePetState();
    if (typeof syncPetToWidget === 'function') syncPetToWidget();
  }
  ecoSave();
  updateCoinDisplays();
  renderDevPanel();
}

function devResetDaily() {
  ecoState.daily = { streak: ecoState.daily.streak, lastClaim: ecoYesterdayISO() };
  ecoSave();
  showDailyDialog();
}

function devResetWordle() {
  try { localStorage.removeItem('bg_wordle_day_v2'); localStorage.removeItem('bg_wordle_day_v2_en'); } catch (e) {}
  renderDevPanel();
}

function devAddStudyHour() {
  ecoRollDay();
  ecoState.studyMinToday += 59;
  ecoState.focusSinceChest = Math.max(ecoState.focusSinceChest, 59);
  ecoOnFocusMinute();
  renderDevPanel();
}

function renderDevPanel() {
  const el = document.getElementById('devPanelBody');
  if (!el) return;
  if (!ecoState.dev) {
    el.innerHTML =
      '<div class="flex items-center gap-1.5">' +
        '<input id="devCodeInput" type="password" inputmode="numeric" maxlength="8" placeholder="Kod" class="w-24 bg-warm-900 border border-warm-700 rounded-lg px-2 py-1 text-xs text-white" />' +
        '<button type="button" onclick="submitDevCode()" class="px-3 py-1 rounded-lg bg-warm-800 hover:bg-warm-700 text-warm-200 text-xs font-bold border border-warm-700">Aç</button>' +
        '<span id="devCodeMsg" class="text-[10px] font-bold text-rose-300"></span>' +
      '</div>';
    return;
  }
  el.innerHTML =
    '<div class="text-[11px] font-bold text-sage-300 mb-1.5">Açık: altın ve elmas sınırsız, kilitler kapalı.</div>' +
    '<div class="text-[10px] font-bold text-warm-300 mb-1">Sandık aç:</div>' +
    '<div class="grid grid-cols-4 gap-1.5 mb-2">' + CHEST_TIERS.map(t =>
      '<button type="button" onclick="renderChestScene(chestTier(\'' + t.id + '\'))" class="store-chest" style="--chest-glow:' + t.color + '">' +
      '<img src="' + chestFrameUrl(t.id, 0) + '" alt="" class="pixelated" /><span class="text-[9px] font-bold text-white leading-tight">' + t.rarity + '</span></button>').join('') + '</div>' +
    '<div class="grid grid-cols-2 gap-1.5">' +
      '<button type="button" onclick="ecoDropChest(); switchMobileTab(\'room\')" class="dev-btn">Odaya sandık düşür</button>' +
      '<button type="button" onclick="devAddStudyHour()" class="dev-btn">+1 saat çalışma</button>' +
      '<button type="button" onclick="devResetDaily()" class="dev-btn">Günlük ödülü yenile</button>' +
      '<button type="button" onclick="devResetWordle()" class="dev-btn">Kelime oyununu sıfırla</button>' +
      '<button type="button" onclick="ecoState.devForceSpecial = !ecoState.devForceSpecial; renderDevPanel()" class="dev-btn col-span-2">Sandıktan pet/skin çıkar: ' + (ecoState.devForceSpecial ? 'Açık' : 'Kapalı') + '</button>' +
      '<button type="button" onclick="exitDevMode()" class="dev-btn col-span-2">Geliştirici modundan çık</button>' +
    '</div>';
}

ecoLoad();

// ---------------------------------------------------------------- TESTÇİ SÜRÜMÜ
// Kapalı test (Play Alpha) süresince Android uygulamasında her şey açık:
// sınırsız altın/elmas/bilet, tüm kilitler kapalı (geliştirici modunun aynısı).
// Web sürümü etkilenmez. ÜRETİME (Production) ÇIKMADAN ÖNCE false YAPILMALI.
const BDC_TESTER_BUILD = true;
(function applyTesterBuild() {
  const android = typeof window.AndroidStreakBridge !== 'undefined';
  if (!BDC_TESTER_BUILD || !android) {
    // Testçi sürümünden normal sürüme geçen cihaz gerçek bakiyesine döner.
    if (ecoState.testerAuto) {
      ecoState.testerAuto = false;
      ecoState.dev = false;
      userCoins = ecoState.realGold || 0;
      userGems = ecoState.realGems || 0;
      ecoSave();
    }
    return;
  }
  if (ecoState.dev || ecoState.testerOptOut) return;
  ecoState.realGold = userCoins;
  ecoState.realGems = userGems;
  ecoState.dev = true;
  ecoState.testerAuto = true;
  ecoSave();
})();
