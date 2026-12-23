// =========================================================================
// ELMAS DÜKKÂNI — Google Play ile elmas satın alma ve elmasla altın alma.
//  - Gerçek ödeme yalnızca Android uygulamasında, AndroidBilling köprüsüyle
//    (BillingBridge.java) yapılır. Fiyatlar Google Play'den gelir; ürünler
//    Play Console'da aynı kimliklerle "tek seferlik ürün" olarak açılmalıdır.
//  - Sıra: Play onaylar -> satın alma kodu "görüldü" listesine yazılır ve elmas
//    eklenir -> ürün tüketilir. Yarıda kalırsa açılışta kaldığı yerden sürer;
//    aynı kod ikinci kez elmas vermez.
// =========================================================================
const GEM_PACKS = [
  { id: 'gems_50', gems: 50, icon: '💎' },
  { id: 'gems_150', gems: 150, icon: '💎' },
  { id: 'gems_400', gems: 400, icon: '👜' },
  { id: 'gems_1000', gems: 1000, icon: '🧰' }
];
const GOLD_PACKS = [
  { gems: 5, gold: 150 },
  { gems: 15, gold: 500 },
  { gems: 40, gold: 1500 }
];
const GEM_TOKENS_KEY = 'studyWithMe_gemTokens_v1';
const gemShop = { status: 'off', prices: {}, busy: false };   // off | loading | ready | error

function gemBridge() { return window.AndroidBilling || null; }

function gemTokens() {
  try { const l = JSON.parse(localStorage.getItem(GEM_TOKENS_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}

function gemShopInit() {
  if (!gemBridge()) return;
  gemShop.status = 'loading';
  gemBridge().start(JSON.stringify(GEM_PACKS.map(p => p.id)));
}

// ---------------------------------------------------------------- NATIVE CALLBACKS
// list: [{ id, price }]
window.onGemProducts = function (list) {
  gemShop.prices = {};
  (list || []).forEach(p => { gemShop.prices[p.id] = p.price; });
  gemShop.status = Object.keys(gemShop.prices).length ? 'ready' : 'error';
  if (typeof renderStoreIfOpen === 'function') renderStoreIfOpen();
};

window.onGemPurchase = function (productId, quantity, token) {
  gemShop.busy = false;
  const pack = GEM_PACKS.find(p => p.id === productId);
  if (!pack || !token) return;
  const seen = gemTokens();
  if (!seen.includes(token)) {
    try { localStorage.setItem(GEM_TOKENS_KEY, JSON.stringify(seen.concat(token).slice(-200))); }
    catch (e) { return; }                       // not recorded: leave it unconsumed, retried on next start
    const n = pack.gems * Math.max(1, Number(quantity) || 1);
    ecoAddGems(n);
    if (typeof appToast === 'function') appToast('💎 +' + n + ' elmas eklendi. Teşekkürler!', 4000);
  }
  if (gemBridge()) gemBridge().consume(token);
  if (typeof renderStoreIfOpen === 'function') renderStoreIfOpen();
};

// kind: 'cancel' | 'pending' | 'error'
window.onGemPurchaseState = function (kind) {
  gemShop.busy = false;
  const msg = kind === 'pending' ? 'Ödemen onay bekliyor. Onaylanınca elmasların eklenir.' : kind === 'error' ? 'Satın alma tamamlanamadı. Ücret alınmadıysa tekrar dene.' : '';
  if (msg && typeof appToast === 'function') appToast(msg, 4000);
  if (typeof renderStoreIfOpen === 'function') renderStoreIfOpen();
};

// ---------------------------------------------------------------- ACTIONS
function buyGemPack(id) {
  if (!gemBridge() || gemShop.status !== 'ready' || !gemShop.prices[id] || gemShop.busy) return;
  gemShop.busy = true;
  setTimeout(() => { gemShop.busy = false; }, 5000);   // double-tap guard only
  gemBridge().buy(id);
}

function buyGold(gems) {
  const o = GOLD_PACKS.find(p => p.gems === gems);
  if (!o || userGems < o.gems) return;
  userGems -= o.gems;
  ecoAddGold(o.gold);
  if (typeof appToast === 'function') appToast('🪙 +' + ecoFmt(o.gold) + ' altın');
  renderStoreModal();
}

// ---------------------------------------------------------------- STORE SECTIONS
function gemShopHtml() {
  const ready = gemShop.status === 'ready';
  const cards = GEM_PACKS.map(p => {
    const price = gemShop.prices[p.id];
    return '<button type="button" onclick="buyGemPack(\'' + p.id + '\')"' + (ready && price ? '' : ' disabled') + ' class="store-chest' + (ready && price ? '' : ' store-cant') + '" style="--chest-glow:#38bdf8">' +
      '<span class="text-2xl leading-none py-1">' + p.icon + '</span>' +
      '<span class="text-sm font-extrabold text-sky-300" data-no-i18n>' + p.gems + ' 💎</span>' +
      '<span class="text-[11px] font-extrabold text-white" data-no-i18n>' + (price ? escapeHtml(price) : '—') + '</span></button>';
  }).join('');
  const note = !gemBridge() ? 'Elmas satın alma yalnızca Google Play’den yüklenen Android uygulamasında çalışır.'
    : gemShop.status === 'loading' ? 'Fiyatlar yükleniyor…'
    : ready ? 'Ödeme Google Play üzerinden yapılır.'
    : 'Google Play mağazasına ulaşılamadı. Bağlantını denetleyip tekrar dene.';
  return '<section class="store-section" id="storeGems"><h3 class="store-h">💎 Elmas Satın Al</h3><div class="store-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + cards + '</div>' +
    '<div class="flex items-center justify-between gap-2 mt-2"><span class="text-[10px] text-warm-400">' + note + '</span>' +
    (gemShop.status === 'error' ? '<button type="button" onclick="gemShopInit(); renderStoreModal()" class="shrink-0 px-2.5 py-1 rounded-lg bg-warm-800 text-[10px] font-extrabold text-warm-100">Tekrar dene</button>' : '') + '</div></section>';
}

function goldShopHtml() {
  return '<section class="store-section"><h3 class="store-h">🪙 Elmasla Altın Al</h3><div class="flex gap-2">' + GOLD_PACKS.map(o => {
    const can = userGems >= o.gems;
    return '<button type="button" onclick="buyGold(' + o.gems + ')"' + (can ? '' : ' disabled') + ' class="flex-1 py-2 rounded-xl border border-warm-700 bg-warm-950 text-xs font-extrabold text-yellow-300' + (can ? '' : ' store-cant') + '" data-no-i18n>🪙 ' + ecoFmt(o.gold) + '<br><span class="text-sky-300">💎 ' + o.gems + '</span></button>';
  }).join('') + '</div></section>';
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gemShopInit); else gemShopInit();
