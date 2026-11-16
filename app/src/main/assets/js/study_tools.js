// =========================================================================
// ÇALIŞ SEKMESİ ARAÇLARI (v5)
//  - Sade ana görünüm: sayaç + 4 tuş (Teknik / Kronometre / Hedefler /
//    Kayıtlar). Tuşlar aynı kart içinde bir alt sayfa açar, "←" geri döner.
//  - Kronometre: pomodorodan bağımsız, serbest süre. Başlangıç zamanı
//    saklandığı için uygulama kapansa da saymaya devam eder. Bitince
//    kayıtlara (ders etiketiyle) eklenebilir.
//  - Ses: tek dokunuşla tüm sesleri susturan tuş (çalış ekranı, odadaki
//    seans çubuğu, tam ekran odak). Yağmur artık kendiliğinden açılmaz.
//  - Odada seans çubuğu: seans sürerken duraklat / devam / bitir / ses.
// =========================================================================

// ---------------------------------------------------------------- ALT SAYFALAR
const STUDY_SUB_TITLES = { tech: '🍅 Teknik', stopwatch: '⏱️ Kronometre', goals: '🎯 Hedefler', records: '📊 Kayıtlar' };
let studySubOpen = '';

function openStudySub(key) {
  if (!STUDY_SUB_TITLES[key]) return;
  if (window.innerWidth < 1024 && typeof currentMobileTab !== 'undefined' && currentMobileTab !== 'study') switchMobileTab('study');
  if (window.innerWidth >= 1024 && typeof switchRightClusterTab === 'function') switchRightClusterTab('focus');
  studySubOpen = key;
  const home = document.getElementById('studyHome'), sub = document.getElementById('studySub');
  if (!home || !sub) return;
  home.classList.add('hidden');
  sub.classList.remove('hidden');
  sub.classList.add('flex');
  document.getElementById('studySubTitle').textContent = STUDY_SUB_TITLES[key];
  sub.querySelectorAll('[data-study-sub]').forEach(p => {
    const on = p.dataset.studySub === key;
    p.classList.toggle('hidden', !on);
    p.classList.toggle('flex', on);
  });
  if (key === 'goals') { if (typeof renderExamGoalCard === 'function') renderExamGoalCard(); if (typeof renderStudyGoals === 'function') renderStudyGoals(); }
  if (key === 'records' && typeof renderSessionLog === 'function') renderSessionLog();
  if (key === 'tech' && typeof renderDefaultTechSelect === 'function') renderDefaultTechSelect();
  if (key === 'stopwatch') swRender();
  const panel = document.getElementById('clusterPanelFocus');
  if (panel && panel.scrollIntoView && window.innerWidth < 1024) { try { document.getElementById('mainWorkspaceGrid').scrollTop = 0; } catch (e) {} }
}

function closeStudySub() {
  studySubOpen = '';
  const home = document.getElementById('studyHome'), sub = document.getElementById('studySub');
  if (!home || !sub) return;
  sub.classList.add('hidden');
  sub.classList.remove('flex');
  home.classList.remove('hidden');
}

// ---------------------------------------------------------------- KRONOMETRE
const SW_KEY = 'studyWithMe_stopwatch_v1';
const swState = { running: false, startedAt: 0, accMs: 0, laps: [] };
try {
  const s = JSON.parse(localStorage.getItem(SW_KEY) || 'null');
  if (s) Object.assign(swState, { running: !!s.running, startedAt: +s.startedAt || 0, accMs: +s.accMs || 0, laps: Array.isArray(s.laps) ? s.laps.slice(0, 50) : [] });
} catch (e) {}
let swTimer = null;

function swSave() { try { localStorage.setItem(SW_KEY, JSON.stringify(swState)); } catch (e) {} }
function swElapsed() { return swState.accMs + (swState.running ? Math.max(0, Date.now() - swState.startedAt) : 0); }
function swFmt(ms) {
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = n => String(n).padStart(2, '0');
  return h ? h + ':' + p(m) + ':' + p(s) : p(m) + ':' + p(s);
}

function swToggle() {
  if (swState.running) {
    swState.accMs = swElapsed();
    swState.running = false;
  } else {
    if (typeof timerState !== 'undefined' && timerState.running) {
      toggleTimerStartPause(); // pomodoroyu duraklat, ikisi aynı anda saymasın
      if (typeof appToast === 'function') appToast('Pomodoro sayacı duraklatıldı, kronometre başladı.');
    }
    swState.startedAt = Date.now();
    swState.running = true;
  }
  swSave();
  swRender();
}

function swLap() {
  const e = swElapsed();
  if (e < 1000) return;
  swState.laps.unshift(e);
  swState.laps = swState.laps.slice(0, 50);
  swSave();
  swRender();
}

function swReset() {
  if (swElapsed() >= 60000 && !swState.confirmReset) {
    swState.confirmReset = true;
    if (typeof appToast === 'function') appToast('Sıfırlamak için 🔄 tuşuna bir daha bas. (Kaydetmek istersen 💾)');
    setTimeout(() => { swState.confirmReset = false; }, 3500);
    return;
  }
  swState.confirmReset = false;
  swState.running = false;
  swState.accMs = 0;
  swState.startedAt = 0;
  swState.laps = [];
  swSave();
  swRender();
}

let swPickedSubject = null;
function swAskSave() {
  const min = Math.floor(swElapsed() / 60000);
  if (min < 1) { if (typeof appToast === 'function') appToast('Kaydetmek için en az 1 dakika gerekli.'); return; }
  if (swState.running) { swState.accMs = swElapsed(); swState.running = false; swSave(); swRender(); }
  swPickedSubject = typeof lastSubjectUsed !== 'undefined' ? lastSubjectUsed : '';
  const body = appSheet('sheetSwSave', '💾 ' + min + ' dakikayı kaydet');
  const subs = typeof STUDY_SUBJECTS !== 'undefined' ? STUDY_SUBJECTS : [];
  body.innerHTML =
    '<div class="flex flex-col gap-2">' +
      '<div class="text-[12px] text-warm-300">Hangi derse çalıştın?</div>' +
      '<div class="flex flex-wrap gap-1" id="swSubjects">' + subs.map(s =>
        '<button type="button" onclick="swPickSubject(\'' + s.id + '\')" data-sub="' + s.id + '" class="px-2 py-1 rounded-lg border text-[11px] font-bold ' + (s.cls || '') + '"' +
        (s.cls ? '' : ' style="background:' + s.hex + '33;color:' + s.hex + ';border-color:' + s.hex + '66"') + '>' + s.icon + ' ' + escapeHtml(s.name) + '</button>').join('') + '</div>' +
      '<input id="swTopic" type="text" maxlength="60" placeholder="Konu (isteğe bağlı)" class="' + (typeof UI_INPUT !== 'undefined' ? UI_INPUT : '') + '" />' +
      '<div class="grid grid-cols-2 gap-1.5 pt-1">' +
        '<button type="button" onclick="closeAppSheet(\'sheetSwSave\')" class="' + UI_BTN_GHOST + '">Vazgeç</button>' +
        '<button type="button" onclick="swDoSave()" class="' + UI_BTN_PRIMARY + '">Kaydet</button>' +
      '</div>' +
    '</div>';
  swPickSubject(swPickedSubject, true);
}

function swPickSubject(id, keep) {
  swPickedSubject = (!keep && swPickedSubject === id) ? '' : id;
  document.querySelectorAll('#swSubjects [data-sub]').forEach(b => {
    const on = b.dataset.sub === swPickedSubject;
    b.classList.toggle('ring-2', on);
    b.classList.toggle('ring-white', on);
    b.classList.toggle('opacity-50', !!swPickedSubject && !on);
  });
}

function swDoSave() {
  const min = Math.floor(swElapsed() / 60000);
  if (min < 1 || typeof logRecordSession !== 'function') return;
  const entry = logRecordSession(min, 'stopwatch');
  entry.src = 'stopwatch';
  entry.subject = swPickedSubject || '';
  const t = document.getElementById('swTopic');
  entry.topic = t ? t.value.trim() : '';
  lastSubjectUsed = entry.subject;
  saveSessionLog();
  if (typeof renderSessionLog === 'function') renderSessionLog();
  if (typeof updateDailyGoalMiniBar === 'function') updateDailyGoalMiniBar();
  if (typeof renderQuickStartCard === 'function') renderQuickStartCard();
  closeAppSheet('sheetSwSave');
  swState.confirmReset = true;
  swReset();
  if (typeof appToast === 'function') appToast('✅ ' + min + ' dakika kayıtlarına eklendi.');
}

function swRender() {
  const e = swElapsed();
  const d = document.getElementById('swDisplay');
  if (d) d.textContent = swFmt(e);
  const b = document.getElementById('swMainBtn');
  if (b) {
    b.textContent = swState.running ? '⏸️ Duraklat' : (e > 0 ? '▶️ Devam' : '▶️ Başlat');
    b.className = 'study-main-btn ' + (swState.running ? 'bg-amber-600 hover:bg-amber-500' : 'bg-sage-600 hover:bg-sage-500');
  }
  const save = document.getElementById('swSaveBtn');
  if (save) save.classList.toggle('hidden', e < 60000);
  const tile = document.getElementById('studyTileSwSub');
  if (tile) tile.textContent = swState.running ? '● ' + swFmt(e) : (e > 0 ? '⏸ ' + swFmt(e) : 'Serbest süre tut');
  const laps = document.getElementById('swLaps');
  if (laps && laps.dataset.n !== String(swState.laps.length)) {
    laps.dataset.n = String(swState.laps.length);
    laps.innerHTML = swState.laps.map((ms, i) => {
      const prev = swState.laps[i + 1] || 0;
      return '<div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-warm-950/70 border border-warm-800 text-[12px]">' +
        '<span class="font-bold text-warm-300">🚩 Tur ' + (swState.laps.length - i) + '</span>' +
        '<span class="text-warm-400">+' + swFmt(ms - prev) + '</span>' +
        '<span class="font-mono-timer font-extrabold text-white">' + swFmt(ms) + '</span></div>';
    }).join('');
  }
  renderRoomSessionBar();
  if (swState.running && !swTimer) swTimer = setInterval(swRender, 500);
  if (!swState.running && swTimer) { clearInterval(swTimer); swTimer = null; }
}

// ---------------------------------------------------------------- SES
function anySoundPlaying() {
  const s = typeof activeSounds !== 'undefined' ? activeSounds : {};
  if (Object.keys(s).some(k => s[k])) return true;
  const a = document.getElementById('customAudioElement');
  return !!(a && a.src && !a.paused);
}

function stopAllSounds() {
  if (typeof activeSounds !== 'undefined') {
    Object.keys(activeSounds).forEach(k => {
      if (activeSounds[k]) { try { activeSounds[k].stop(); } catch (e) {} activeSounds[k] = null; }
    });
  }
  const a = document.getElementById('customAudioElement');
  if (a) { try { a.pause(); } catch (e) {} }
  if (typeof syncAudioUIButtons === 'function') syncAudioUIButtons();
}

// Ses çalıyorsa tek dokunuşla sustur; çalmıyorsa hızlı ses seçimini aç.
function soundQuickToggle() {
  if (anySoundPlaying()) {
    stopAllSounds();
    if (typeof appToast === 'function') appToast('🔇 Tüm sesler kapatıldı');
    return;
  }
  openSoundSheet();
}

function openSoundSheet() {
  const body = appSheet('sheetSound', '🎧 Çalışma sesi');
  const snd = typeof activeSounds !== 'undefined' ? activeSounds : {};
  const chip = (ch, label) => '<button type="button" onclick="toggleBuiltInChannel(\'' + ch + '\'); openSoundSheet()" class="py-3 rounded-xl border text-sm font-extrabold ' +
    (snd[ch] ? 'bg-terracotta-600 border-terracotta-400 text-white' : 'bg-warm-950/70 border-warm-800 text-warm-200') + '">' + label + '</button>';
  body.innerHTML =
    '<div class="flex flex-col gap-2">' +
      '<div class="text-[12px] text-warm-300">İstediğini aç, istediğini kapat. Sesler kendiliğinden açılmaz.</div>' +
      '<div class="grid grid-cols-2 gap-1.5">' + chip('rain', '🌧️ Yağmur') + chip('lofi', '🎹 Lo-fi') + chip('fire', '🔥 Şömine') + chip('focus', '🎧 Odak tonu') + '</div>' +
      '<div class="grid grid-cols-2 gap-1.5 pt-1">' +
        '<button type="button" onclick="stopAllSounds(); openSoundSheet()" class="' + UI_BTN_GHOST + '">🔇 Hepsini kapat</button>' +
        '<button type="button" onclick="closeAppSheet(\'sheetSound\'); openModal(\'music\')" class="' + UI_BTN_GHOST + '">🎵 Kendi müziğim</button>' +
      '</div>' +
    '</div>';
}

function renderSoundButtons() {
  const on = anySoundPlaying();
  document.querySelectorAll('[data-sound-btn]').forEach(b => {
    b.textContent = on ? '🔊' : '🔇';
    b.classList.toggle('is-on', on);
    b.title = on ? 'Sesleri kapat' : 'Ses aç';
  });
}

// ---------------------------------------------------------------- ODADA SEANS ÇUBUĞU
function renderRoomSessionBar() {
  const bar = document.getElementById('roomSessionBar');
  if (!bar || typeof timerState === 'undefined') return;
  const inSession = typeof sessionInProgress === 'function' && sessionInProgress() && !timerState.countdownActive;
  const swOn = !inSession && swState.running;
  bar.classList.toggle('hidden', !(inSession || swOn));
  const qs = document.getElementById('quickStartCard');
  if (qs) qs.style.visibility = (inSession || swOn) ? 'hidden' : '';
  if (!(inSession || swOn)) return;
  const t = document.getElementById('roomBarTime'), lbl = document.getElementById('roomBarLabel'), pb = document.getElementById('roomBarPause'), fin = document.getElementById('roomBarFinish');
  if (inSession) {
    if (t) t.textContent = formatTimerSeconds(timerState.remainingSec);
    if (lbl) lbl.textContent = timerState.phase === 'work' ? (timerState.running ? 'Odaklanıyoruz' : 'Duraklatıldı') : 'Mola';
    if (pb) { pb.innerHTML = timerState.running ? '⏸️ <span>Duraklat</span>' : '▶️ <span>Devam</span>'; pb.onclick = () => toggleTimerStartPause(); }
    if (fin) { fin.classList.remove('hidden'); fin.onclick = () => requestFinishSession(); }
  } else {
    if (t) t.textContent = swFmt(swElapsed());
    if (lbl) lbl.textContent = 'Kronometre';
    if (pb) { pb.innerHTML = '⏸️ <span>Duraklat</span>'; pb.onclick = () => swToggle(); }
    if (fin) { fin.classList.remove('hidden'); fin.onclick = () => openStudySub('stopwatch'); }
  }
}

// ---------------------------------------------------------------- KANCALAR
function initStudyTools() {
  // Sayaç arayüzü her güncellendiğinde: oda çubuğu, ses tuşları, teknik alt yazısı
  if (typeof updateTimerUI === 'function' && !updateTimerUI.__studyTools) {
    const raw = updateTimerUI;
    window.updateTimerUI = function () {
      const r = raw.apply(this, arguments);
      try {
        renderRoomSessionBar();
        renderSoundButtons();
        const sub = document.getElementById('studyTileTechSub');
        const tech = typeof getActiveTechnique === 'function' ? getActiveTechnique() : null;
        if (sub && tech) sub.textContent = tech.workMin + ' dk odak • ' + tech.breakMin + ' dk mola';
      } catch (e) {}
      return r;
    };
    window.updateTimerUI.__studyTools = true;
  }
  if (typeof syncAudioUIButtons === 'function') {
    const rawSync = syncAudioUIButtons;
    window.syncAudioUIButtons = function () { const r = rawSync.apply(this, arguments); renderSoundButtons(); return r; };
  }
  // Pomodoro başlarken kronometre sayıyorsa onu duraklat
  if (typeof toggleTimerStartPause === 'function') {
    const rawToggle = toggleTimerStartPause;
    window.toggleTimerStartPause = function () {
      if (swState.running && !(typeof timerState !== 'undefined' && timerState.running)) {
        swState.accMs = swElapsed(); swState.running = false; swSave(); swRender();
      }
      return rawToggle.apply(this, arguments);
    };
  }
  const a = document.getElementById('customAudioElement');
  if (a) ['play', 'pause', 'ended'].forEach(ev => a.addEventListener(ev, renderSoundButtons));
  swRender();
  renderSoundButtons();
  if (typeof updateTimerUI === 'function') { try { updateTimerUI(); } catch (e) {} }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(initStudyTools, 0));
else setTimeout(initStudyTools, 0);
