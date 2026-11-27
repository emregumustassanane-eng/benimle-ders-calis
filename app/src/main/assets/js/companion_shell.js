// =========================================================================
// v4 KABUK — sade ana ekran ve yeni gezinme.
//  - Oda ekranında yalnızca sahne, konuşma balonu, "Tek Tuşla Başla" kartı
//    ve bir "⋯" menüsü kalır (tam ekran, güç tasarrufu, animasyon, hava).
//  - Yağmur / müzik / hava durumu "Çalışma Arkadaşım > Oda" menüsüne taşındı.
//  - Hava durumu: Canlı (Open-Meteo, anahtarsız) ya da elle seçilir; pencerenin
//    üstüne yağmur, kar, bulut, sis, fırtına ve gece efekti çizer.
//  - Güç tasarrufu modu: ekran yatay, karanlık, yalnızca sayaç.
//  - Üst çubuktaki çevrimiçi tuşu modu gösterir (yeşil nokta = çevrimiçi).
// =========================================================================

// ---------------------------------------------------------------- NAV HELPERS
function openGameHall() {
  if (window.innerWidth < 1024 && typeof switchMobileTab === 'function') switchMobileTab('games');
  else openModal('games');
}

function toggleRoomMoreMenu(force) {
  const m = document.getElementById('roomMoreMenu');
  if (!m) return;
  const show = typeof force === 'boolean' ? force : m.classList.contains('hidden');
  m.classList.toggle('hidden', !show);
  if (show && typeof togglePosePicker === 'function') togglePosePicker(false);
}
document.addEventListener('click', e => {
  const m = document.getElementById('roomMoreMenu');
  if (!m || m.classList.contains('hidden')) return;
  if (!e.target.closest('#roomMoreMenu') && !e.target.closest('#roomMoreBtn')) m.classList.add('hidden');
});

function updateOnlineModeBtn() {
  const on = typeof onlineState !== 'undefined' && onlineState.mode === 'online';
  const dot = document.getElementById('onlineModeDot');
  const lbl = document.getElementById('onlineModeLabel');
  const btn = document.getElementById('onlineModeBtn');
  if (dot) dot.className = 'absolute -right-0.5 -bottom-0.5 w-2 h-2 rounded-full ring-2 ring-warm-900 ' + (on ? 'bg-emerald-400' : 'bg-warm-500');
  if (lbl) lbl.textContent = on ? 'Online' : 'Offline';
  if (btn) {
    btn.classList.toggle('is-online', on);
    btn.title = on ? 'Çevrimiçisin: odalar, arkadaşlar, yarışlar' : 'Çevrimdışısın. Dokun: çevrimiçi moda geç, arkadaşlarınla çalış';
  }
}
// Odadaki büyük "Çevrimiçi" tuşu doğrudan çevrimiçi ekranı açar.
function goOnlineFromRoom() {
  if (typeof openOnlineHub === 'function') openOnlineHub('home');
  updateOnlineModeBtn();
}

if (typeof window.launchChoose === 'function') {
  const _launchChooseRaw = window.launchChoose;
  window.launchChoose = function (mode, quick) {
    const r = _launchChooseRaw.apply(this, arguments);
    updateOnlineModeBtn();
    return r;
  };
}

// Desktop: the three "Çalışma Arkadaşım" screens get a small tab strip in
// their header (phones use the bottom sub-tab bar instead).
function decorateBuddyModals() {
  const tabs = typeof BUDDY_TABS !== 'undefined' ? BUDDY_TABS : [];
  const ids = { avatar: 'modalAvatar', roomUpgrade: 'modalRoomUpgrade', pets: 'modalPets' };
  Object.entries(ids).forEach(([key, id]) => {
    const head = document.querySelector('#' + id + ' .compact-modal-box > div');
    if (!head || head.querySelector('.buddy-tabs')) return;
    const strip = document.createElement('div');
    strip.className = 'buddy-tabs hidden lg:flex items-center gap-1 bg-warm-900 rounded-xl p-0.5 border border-warm-800';
    strip.innerHTML = tabs.map(t => '<button type="button" onclick="openModal(\'' + t.key + '\')" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold ' +
      (t.key === key ? 'bg-terracotta-600 text-white' : 'text-warm-300 hover:bg-warm-800') + '">' + t.icon + ' ' + t.label + '</button>').join('');
    head.insertBefore(strip, head.children[1] || null);
  });
}

// ---------------------------------------------------------------- WEATHER
const WEATHER_KEY = 'studyWithMe_weather_v1';
const WEATHER_KINDS = [
  { id: 'clear', icon: '☀️', name: 'Açık' },
  { id: 'cloudy', icon: '☁️', name: 'Bulutlu' },
  { id: 'rain', icon: '🌧️', name: 'Yağmurlu' },
  { id: 'storm', icon: '⛈️', name: 'Fırtına' },
  { id: 'snow', icon: '❄️', name: 'Karlı' },
  { id: 'fog', icon: '🌫️', name: 'Sisli' }
];
// mode: 'view' (manzaranın kendi havası) | 'manual' | 'live'
const weatherState = { mode: 'view', manual: 'rain', place: null, live: null };
try { Object.assign(weatherState, JSON.parse(localStorage.getItem(WEATHER_KEY) || '{}')); } catch (e) {}

function saveWeather() {
  try { localStorage.setItem(WEATHER_KEY, JSON.stringify(weatherState)); } catch (e) {}
}

function weatherKind(id) { return WEATHER_KINDS.find(k => k.id === id) || WEATHER_KINDS[0]; }

// WMO weather code -> our kinds
function weatherFromCode(code) {
  if (code == null) return 'clear';
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

// The effect actually drawn: null = let the window view decide.
function weatherEffective() {
  if (weatherState.mode === 'manual') return { kind: weatherState.manual, night: false };
  if (weatherState.mode === 'live' && weatherState.live) return { kind: weatherFromCode(weatherState.live.code), night: weatherState.live.isDay === 0 };
  return null;
}

async function weatherFetchLive(force) {
  const pl = weatherState.place;
  if (!pl) return;
  const fresh = weatherState.live && Date.now() - weatherState.live.at < 25 * 60 * 1000;
  if (fresh && !force) return;
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + pl.lat.toFixed(2) + '&longitude=' + pl.lon.toFixed(2) + '&current=temperature_2m,weather_code,is_day&timezone=auto';
    const r = await fetch(url);
    const j = await r.json();
    if (!j.current) throw new Error('no data');
    weatherState.live = { code: j.current.weather_code, temp: Math.round(j.current.temperature_2m), isDay: j.current.is_day, at: Date.now() };
    saveWeather();
  } catch (e) {
    if (force) appToast('Hava durumu alınamadı. İnternet bağlantını kontrol et.');
  }
  weatherApplied();
}

function weatherUseLocation() {
  if (!navigator.geolocation) { appToast('Bu cihaz konum vermiyor, şehir adını yazabilirsin'); return; }
  appToast('📍 Konum alınıyor…');
  navigator.geolocation.getCurrentPosition(pos => {
    // Rounded to ~1 km: enough for weather, less precise than a real position.
    weatherState.place = { lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100, name: 'Konumun' };
    weatherState.mode = 'live';
    saveWeather();
    weatherFetchLive(true);
  }, () => appToast('Konum izni verilmedi. Şehir adını yazarak da kullanabilirsin.'), { enableHighAccuracy: false, timeout: 12000, maximumAge: 3600000 });
}

async function weatherSearchCity() {
  const inp = document.getElementById('weatherCityInput');
  const q = inp && inp.value.trim();
  if (!q) return;
  try {
    const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=tr&name=' + encodeURIComponent(q));
    const j = await r.json();
    const g = j.results && j.results[0];
    if (!g) { appToast('“' + q + '” bulunamadı'); return; }
    weatherState.place = { lat: g.latitude, lon: g.longitude, name: g.name };
    weatherState.mode = 'live';
    saveWeather();
    await weatherFetchLive(true);
  } catch (e) { appToast('Şehir aranamadı. İnternet bağlantını kontrol et.'); }
}

function setWeatherMode(mode, kind) {
  weatherState.mode = mode;
  if (mode === 'manual' && kind) weatherState.manual = kind;
  saveWeather();
  if (mode === 'live') {
    if (!weatherState.place) { weatherApplied(); return; }
    weatherFetchLive(false);
  }
  weatherApplied();
}

function weatherApplied() {
  renderWeatherChip();
  renderAtmosBox();
  if (typeof drawRoomScene === 'function' && typeof roomSceneVisible === 'function' && roomSceneVisible()) drawRoomScene();
}

function renderWeatherChip() {
  const el = document.getElementById('roomWeatherChip');
  if (!el) return;
  if (weatherState.mode !== 'live' || !weatherState.live) { el.innerHTML = ''; return; }
  const k = weatherKind(weatherFromCode(weatherState.live.code));
  el.innerHTML = '<button type="button" onclick="openBuddy(\'roomUpgrade\')" class="px-2 py-1 rounded-xl bg-warm-950/80 backdrop-blur-md border border-warm-700/70 text-[10px] font-bold text-warm-100 shadow" title="Anlık hava durumu">' +
    (weatherState.live.isDay === 0 && k.id === 'clear' ? '🌙' : k.icon) + ' ' + weatherState.live.temp + '°</button>';
}

// Window overlay: wraps js/pixel_room.js drawWindowParticles.
if (typeof window.drawWindowParticles === 'function') {
  const _drawWindowParticlesRaw = window.drawWindowParticles;
  window.drawWindowParticles = function (ctx, r, viewId, tick) {
    const w = weatherEffective();
    if (!w) return _drawWindowParticlesRaw(ctx, r, viewId, tick);
    // The view's own rain/snow would contradict the chosen weather.
    _drawWindowParticlesRaw(ctx, r, (viewId === 'rain_night' || viewId === 'snow') ? 'none' : viewId, tick);
    drawWeatherOverlay(ctx, r, w, tick);
  };
}

function drawWeatherOverlay(ctx, r, w, tick) {
  const px = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), ww, hh); };
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (w.night) px(r.x, r.y, r.w, r.h, 'rgba(8,12,34,0.5)');
  const k = w.kind;
  if (k === 'cloudy' || k === 'rain' || k === 'storm') px(r.x, r.y, r.w, r.h, k === 'cloudy' ? 'rgba(140,150,168,0.32)' : 'rgba(58,66,88,0.42)');
  if (k === 'fog') {
    px(r.x, r.y, r.w, r.h, 'rgba(206,210,218,0.42)');
    for (let i = 0; i < 4; i++) px(r.x + ((i * 17 + tick / 2) % (r.w + 20)) - 20, r.y + 6 + i * 8, 22, 2, 'rgba(235,238,242,0.55)');
  }
  if (k === 'cloudy' || k === 'rain' || k === 'storm') {
    const off = Math.floor(tick / (k === 'cloudy' ? 3 : 2));
    const col = k === 'cloudy' ? '#e6e9ef' : '#8a90a4';
    [[2, 3], [22, 1], [40, 5], [60, 2]].forEach(([cx, cy]) => {
      const x = r.x + ((cx + off) % (r.w + 20)) - 12;
      px(x, r.y + cy, 12, 3, col); px(x + 3, r.y + cy - 1, 6, 1, col);
    });
  }
  if (k === 'rain' || k === 'storm') {
    const n = k === 'storm' ? 26 : 16, sp = k === 'storm' ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const x = r.x + (i * 37 + tick * 2) % r.w, y = r.y + (i * 53 + tick * sp) % r.h;
      px(x, y, 1, 2, '#8fa6cc'); px(x - 1, y + 2, 1, 2, '#8fa6cc');
    }
    if (k === 'storm' && tick % 37 < 1) px(r.x, r.y, r.w, r.h, 'rgba(255,255,255,0.55)');
  }
  if (k === 'snow') {
    for (let i = 0; i < 20; i++) {
      const x = r.x + (i * 41 + Math.round(Math.sin((tick + i * 5) / 4) * 2) + 400) % r.w, y = r.y + (i * 29 + tick) % r.h;
      px(x, y, 1, 1, '#f2f6fb');
    }
  }
  if (w.night && k === 'clear') {
    for (let i = 0; i < 10; i++) if ((i + tick) % 7) px(r.x + (i * 23) % r.w, r.y + (i * 11) % Math.max(1, r.h / 2), 1, 1, '#e8e8ff');
  }
  ctx.restore();
}

// ---------------------------------------------------------------- ATMOSPHERE PANEL (Oda menüsü)
let atmosOpen = true;
function renderAtmosBox() {
  const box = document.getElementById('roomAtmosBox');
  if (!box) return;
  const chip = (on, html, onclick, extra) => '<button type="button" onclick="' + onclick + '" class="atmos-chip ' + (on ? 'is-on' : '') + ' ' + (extra || '') + '">' + html + '</button>';
  const m = weatherState.mode;
  let weatherRow = chip(m === 'live', '📍 Canlı', "setWeatherMode('live')") +
    WEATHER_KINDS.map(k => chip(m === 'manual' && weatherState.manual === k.id, k.icon + ' ' + k.name, "setWeatherMode('manual','" + k.id + "')")).join('') +
    chip(m === 'view', '🖼️ Manzaraya göre', "setWeatherMode('view')");
  let liveLine = '';
  if (m === 'live') {
    const lv = weatherState.live, pl = weatherState.place;
    liveLine = '<div class="flex flex-col gap-1.5 mt-1.5 p-2 rounded-xl bg-warm-950/70 border border-warm-800">' +
      (pl && lv ? '<div class="text-[11px] text-warm-100 font-bold">' + weatherKind(weatherFromCode(lv.code)).icon + ' ' + escapeAtmos(pl.name) + ' • ' + lv.temp + '° • ' + weatherKind(weatherFromCode(lv.code)).name + (lv.isDay === 0 ? ' (gece)' : '') + '</div>'
        : '<div class="text-[11px] text-warm-300">Pencerendeki hava gerçek havayla aynı olsun. Konumunu kullan ya da şehrini yaz:</div>') +
      '<div class="flex gap-1.5">' +
        '<button type="button" onclick="weatherUseLocation()" class="shrink-0 px-2 py-1.5 rounded-lg bg-sky-600/30 border border-sky-500/40 text-sky-100 text-[11px] font-extrabold">📍 Konumum</button>' +
        '<input id="weatherCityInput" type="text" maxlength="40" placeholder="Şehir (ör. Ankara)" value="' + (pl && pl.name !== 'Konumun' ? escapeAtmos(pl.name) : '') + '" class="flex-1 min-w-0 bg-warm-900 border border-warm-700 rounded-lg px-2 py-1 text-xs text-white" onkeydown="if(event.key===\'Enter\')weatherSearchCity()" />' +
        '<button type="button" onclick="weatherSearchCity()" class="shrink-0 px-2 py-1.5 rounded-lg bg-warm-800 text-warm-100 text-[11px] font-extrabold">Ara</button>' +
      '</div>' +
      '<div class="text-[9px] text-warm-500">Veri: Open-Meteo. Konumun yalnızca hava durumunu almak için kullanılır.</div>' +
    '</div>';
  }
  const snd = (typeof activeSounds !== 'undefined') ? activeSounds : {};
  const soundRow =
    chip(!!snd.rain, '🌧️ Yağmur', "toggleBuiltInChannel('rain'); renderAtmosBox()") +
    chip(!!snd.lofi, '🎹 Lo-fi', "toggleBuiltInChannel('lofi'); renderAtmosBox()") +
    chip(!!snd.fire, '🔥 Şömine', "toggleBuiltInChannel('fire'); renderAtmosBox()") +
    chip(!!snd.focus, '🎧 Odak tonu', "toggleBuiltInChannel('focus'); renderAtmosBox()") +
    chip(false, '⚙️ Tüm ses ayarları', "openModal('music')");
  box.innerHTML =
    '<button type="button" onclick="atmosOpen=!atmosOpen; renderAtmosBox()" class="w-full flex items-center justify-between text-left">' +
      '<span class="text-[11px] font-extrabold text-amber-300">🌦️ Hava & Ses</span><span class="text-warm-400 text-xs">' + (atmosOpen ? '▾' : '▸') + '</span></button>' +
    (atmosOpen ?
      '<div class="mt-1.5 text-[10px] font-bold text-warm-400">Hava durumu</div>' +
      '<div class="atmos-row">' + weatherRow + '</div>' + liveLine +
      '<div class="mt-2 text-[10px] font-bold text-warm-400">Ortam sesi</div>' +
      '<div class="atmos-row">' + soundRow + '</div>' : '');
}

function escapeAtmos(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

if (typeof window.renderRoomEditor === 'function') {
  const _renderRoomEditorRaw = window.renderRoomEditor;
  window.renderRoomEditor = function () {
    const r = _renderRoomEditorRaw.apply(this, arguments);
    renderAtmosBox();
    return r;
  };
}
if (typeof window.syncAudioUIButtons === 'function') {
  const _syncAudioRaw = window.syncAudioUIButtons;
  window.syncAudioUIButtons = function () {
    const r = _syncAudioRaw.apply(this, arguments);
    const box = document.getElementById('roomAtmosBox');
    if (box && box.offsetParent) renderAtmosBox();
    return r;
  };
}

// ---------------------------------------------------------------- POWER SAVE (yalnızca sayaç)
let powerSave = { on: false, iv: null, shift: 0 };

function enterPowerSaveMode() {
  if (powerSave.on) return;
  powerSave.on = true;
  let el = document.getElementById('powerSaveOverlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'powerSaveOverlay';
    el.innerHTML =
      '<div class="ps-inner">' +
        '<div class="ps-move">' +
          '<div id="psPhase" class="ps-phase"></div>' +
          '<div id="psTime" class="ps-time font-mono-timer">25:00</div>' +
          '<div id="psSub" class="ps-sub"></div>' +
          '<div class="ps-btns">' +
            '<button type="button" id="psPlay" onclick="powerSaveToggle()">▶</button>' +
            '<button type="button" id="psStop" onclick="requestFinishSession()">⏹</button>' +
            '<button type="button" onclick="exitPowerSaveMode()">✕ Çık</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
  }
  el.classList.add('show');
  document.body.classList.add('power-save');
  try { if (window.AndroidStreakBridge && AndroidStreakBridge.setPowerSave) AndroidStreakBridge.setPowerSave(true); } catch (e) {}
  try {
    if (!window.AndroidStreakBridge && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    }
  } catch (e) {}
  powerSaveTick();
  powerSave.iv = setInterval(powerSaveTick, 1000);
}

function exitPowerSaveMode() {
  if (!powerSave.on) return;
  powerSave.on = false;
  clearInterval(powerSave.iv);
  const el = document.getElementById('powerSaveOverlay');
  if (el) el.classList.remove('show');
  document.body.classList.remove('power-save');
  try { if (window.AndroidStreakBridge && AndroidStreakBridge.setPowerSave) AndroidStreakBridge.setPowerSave(false); } catch (e) {}
  try { if (document.fullscreenElement && document.exitFullscreen) { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); document.exitFullscreen().catch(() => {}); } } catch (e) {}
  if (typeof drawRoomScene === 'function') drawRoomScene();
}

function powerSaveToggle() {
  if (typeof toggleTimerStartPause === 'function') toggleTimerStartPause();
  setTimeout(powerSaveTick, 50);
}

function powerSaveTick() {
  if (!powerSave.on || typeof timerState === 'undefined') return;
  const t = document.getElementById('psTime'), ph = document.getElementById('psPhase'), sub = document.getElementById('psSub');
  const play = document.getElementById('psPlay'), stop = document.getElementById('psStop');
  if (t) t.textContent = formatTimerSeconds(timerState.remainingSec);
  const inProg = typeof sessionInProgress === 'function' ? sessionInProgress() : timerState.running;
  if (ph) ph.textContent = !inProg ? 'Hazır' : (timerState.phase === 'break' ? '☕ Mola' : '📚 Odak') + (timerState.running ? '' : ' • duraklatıldı');
  if (sub) {
    const tech = typeof getActiveTechnique === 'function' ? getActiveTechnique() : null;
    const now = new Date();
    sub.textContent = (tech ? tech.name + ' • ' : '') + 'Saat ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }
  if (play) play.textContent = timerState.running ? '⏸' : '▶';
  if (stop) stop.style.display = inProg ? '' : 'none';
  // Move the clock a few pixels every minute so nothing burns into an OLED screen.
  const m = Math.floor(Date.now() / 60000);
  if (m !== powerSave.shift) {
    powerSave.shift = m;
    const mv = document.querySelector('#powerSaveOverlay .ps-move');
    if (mv) mv.style.transform = 'translate(' + ((m * 7) % 21 - 10) + 'px,' + ((m * 5) % 17 - 8) + 'px)';
  }
}

// The room canvas stops drawing while power save is on.
if (typeof window.roomSceneVisible === 'function') {
  const _roomSceneVisibleRaw = window.roomSceneVisible;
  window.roomSceneVisible = function () { return !powerSave.on && _roomSceneVisibleRaw(); };
}

// ---------------------------------------------------------------- INIT
function initCompanionShell() {
  updateOnlineModeBtn();
  decorateBuddyModals();
  renderWeatherChip();
  if (weatherState.mode === 'live') weatherFetchLive(false);
  setInterval(() => { if (weatherState.mode === 'live') weatherFetchLive(false); }, 10 * 60 * 1000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCompanionShell);
else setTimeout(initCompanionShell, 0);
