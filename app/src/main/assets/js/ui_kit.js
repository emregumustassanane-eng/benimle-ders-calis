// =========================================================================
// UI KIT: small shared helpers for the newer screens (records, exams, online).
//  - appSheet(id, title)  : full-screen sheet on phones, centered panel on
//                           desktop. Returns the body element to fill.
//  - appToast(msg)        : short message at the bottom of the screen.
//  - avatarPortraitUrl(cfg): head-and-shoulders PNG of any avatar config.
//  - randomAvatarCfg(seed): deterministic random avatar (online mock users).
//  - shareOrDownloadText  : saves a backup (download / Android share sheet).
// =========================================================================

function dayISO(d) {
  // Tarihsiz çağrı = bugün (new Date(undefined) geçersizdir; reklam hakkı bu yüzden hiç yenilenmiyordu).
  d = d == null ? new Date() : (d instanceof Date ? d : new Date(d));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function isoToDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function daysUntil(iso) {
  const today = isoToDate(dayISO(new Date()));
  return Math.round((isoToDate(iso) - today) / 86400000);
}

function fmtMinutes(min) {
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return m + ' dk';
  return m ? h + ' sa ' + m + ' dk' : h + ' sa';
}

function trDateLabel(iso, opts) {
  try { return isoToDate(iso).toLocaleDateString('tr-TR', opts || { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { return iso; }
}

// ---------------------------------------------------------------- SHEETS
const APP_SHEETS = {};

const UI_ICON_BELL_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-3px;flex:0 0 auto"><path d="M8.6 4.3A6 6 0 0 1 18 9.2c0 2.6.5 4.3 1.2 5.4M6.2 8.2c-.1 5-1.4 6.3-2.2 7.8h12M10 20a2.2 2.2 0 0 0 4 0M3.5 3.5l17 17"/></svg>';

function appSheet(id, titleHtml, opts) {
  opts = opts || {};
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'app-sheet fixed inset-0 z-[80] hidden bg-warm-950/85 backdrop-blur-md flex items-stretch sm:items-center justify-center sm:p-4';
    el.innerHTML =
      '<div class="app-sheet-panel w-full ' + (opts.wide ? 'sm:max-w-4xl' : 'sm:max-w-2xl') + ' h-full sm:h-auto sm:max-h-[92vh] bg-warm-900 sm:border border-warm-700 sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">' +
        '<div class="app-sheet-head shrink-0 px-3 py-2.5 bg-warm-950/80 border-b border-warm-800 flex items-center gap-2">' +
          '<h2 class="app-sheet-title flex-1 min-w-0 truncate text-sm sm:text-base font-extrabold text-white"></h2>' +
          '<button type="button" class="app-sheet-close w-9 h-9 rounded-xl bg-warm-800 hover:bg-warm-700 text-warm-200 font-extrabold shrink-0" aria-label="Kapat">✕</button>' +
        '</div>' +
        '<div class="app-sheet-tabs shrink-0 hidden"></div>' +
        '<div class="app-sheet-body flex-1 min-h-0 overflow-y-auto p-3"></div>' +
      '</div>';
    el.addEventListener('click', e => { if (e.target === el) closeAppSheet(id); });
    el.querySelector('.app-sheet-close').onclick = () => closeAppSheet(id);
    document.body.appendChild(el);
  }
  el.querySelector('.app-sheet-title').innerHTML = titleHtml;
  el.classList.remove('hidden');
  APP_SHEETS[id] = opts;
  return el.querySelector('.app-sheet-body');
}

function appSheetTabs(id, tabs, active, onPick) {
  const el = document.getElementById(id);
  if (!el) return;
  const bar = el.querySelector('.app-sheet-tabs');
  bar.classList.remove('hidden');
  bar.className = 'app-sheet-tabs shrink-0 flex gap-1 px-2 py-1.5 bg-warm-950/60 border-b border-warm-800 overflow-x-auto';
  bar.innerHTML = tabs.map(t =>
    '<button type="button" data-tab="' + t.key + '" class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition ' +
    (t.key === active ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-300 hover:bg-warm-700') + '">' + t.label + '</button>').join('');
  bar.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => onPick(b.dataset.tab); });
}

function closeAppSheet(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
  const opts = APP_SHEETS[id];
  if (opts && typeof opts.onClose === 'function') opts.onClose();
}

// ---------------------------------------------------------------- TOAST
let appToastTimer = null;
function appToast(msg, ms) {
  let el = document.getElementById('appToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'appToast';
    el.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 z-[120] max-w-[90vw] px-4 py-2 rounded-xl bg-warm-800 border border-warm-600 text-warm-50 text-xs font-bold shadow-2xl transition-opacity duration-300 pointer-events-none text-center';
    document.body.appendChild(el);
  }
  el.innerHTML = msg;
  el.style.opacity = '1';
  clearTimeout(appToastTimer);
  appToastTimer = setTimeout(() => { el.style.opacity = '0'; }, ms || 2600);
}

// ---------------------------------------------------------------- AVATARS
const avatarPortraitCache = new Map();

// Head and shoulders of the pixel avatar (rows 0-33 of the 48x50 sprite).
function avatarPortraitUrl(cfg, scale) {
  scale = scale || 4;
  if (typeof buildAvatarLayers !== 'function' || !cfg) return '';
  const key = JSON.stringify(cfg) + '|' + scale;
  if (avatarPortraitCache.has(key)) return avatarPortraitCache.get(key);
  let url = '';
  try {
    const layers = buildAvatarLayers(cfg, 'write_a', false);
    const cropX = 8, cropY = 0, w = 32, h = 32;
    const cv = document.createElement('canvas');
    cv.width = w * scale; cv.height = h * scale;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layers.body, cropX, cropY, w, h, 0, 0, w * scale, h * scale);
    url = cv.toDataURL('image/png');
  } catch (e) { url = ''; }
  avatarPortraitCache.set(key, url);
  return url;
}

function seededRand(seed) {
  let s = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) s = (s * 31 + str.charCodeAt(i)) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomAvatarCfg(seed) {
  const r = seededRand(seed);
  const pick = list => {
    const arr = (typeof AVATAR_OPTIONS !== 'undefined' && AVATAR_OPTIONS[list]) || [{ id: 'none' }];
    return arr[Math.floor(r() * arr.length)].id;
  };
  return {
    gender: pick('genders'), skin: pick('skins'), eye: pick('eyes'), eyeShape: pick('eyeShapes'),
    hairStyle: pick('hairStyles'), hairColor: pick('hairColors'), outfitStyle: pick('outfitStyles'),
    outfitColor: pick('outfitColors'), glasses: r() < 0.45 ? pick('glasses') : 'none',
    headwear: r() < 0.5 ? pick('headwear') : 'none'
  };
}

function avatarImgHtml(cfg, cls) {
  const url = avatarPortraitUrl(cfg);
  return url
    ? '<img src="' + url + '" alt="" class="pixelated object-cover bg-warm-800 ' + (cls || 'w-10 h-10 rounded-xl') + '" />'
    : '<div class="bg-warm-800 flex items-center justify-center ' + (cls || 'w-10 h-10 rounded-xl') + '">🙂</div>';
}

// ---------------------------------------------------------------- FILES
// In the Android app a download link does nothing, so the native share sheet
// is used (Drive, WhatsApp, e-posta...). In a browser it downloads a file.
function shareOrDownloadText(fileName, text, mime) {
  try {
    if (typeof window.AndroidStreakBridge !== 'undefined' && window.AndroidStreakBridge.shareText) {
      window.AndroidStreakBridge.shareText(fileName, text);
      return true;
    }
  } catch (e) {}
  try {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  } catch (e) { return false; }
}

function copyText(text, okMsg) {
  const done = () => appToast(okMsg || '📋 Kopyalandı');
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => legacyCopy(text) && done());
      return;
    }
  } catch (e) {}
  if (legacyCopy(text)) done();
}

function legacyCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

const UI_INPUT = 'w-full bg-warm-950 border border-warm-700 rounded-lg px-2.5 py-2 text-xs text-warm-100 placeholder-warm-500 focus:outline-none focus:border-terracotta-500';
const UI_BTN = 'px-3 py-2 rounded-xl text-xs font-extrabold transition active:scale-[0.98]';
const UI_BTN_PRIMARY = UI_BTN + ' bg-sage-600 hover:bg-sage-500 text-white';
const UI_BTN_ACCENT = UI_BTN + ' bg-terracotta-600 hover:bg-terracotta-500 text-white';
const UI_BTN_GHOST = UI_BTN + ' bg-warm-800 hover:bg-warm-700 text-warm-200';
const UI_CARD = 'rounded-2xl bg-warm-950/70 border border-warm-800 p-3';
