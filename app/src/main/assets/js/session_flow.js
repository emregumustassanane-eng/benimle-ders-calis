// =========================================================================
// SEANS AKIŞI
//  1. Tek tuşla başla: the room shows one big "start" card using the default
//     technique, or else the one used last time. No menu in between.
//  2. Ödül anı: when a focus session completes, the session-end card (see
//     js/study_log.js) shows what was earned (tickets, gold, chest, deep-focus
//     bonus) with shortcuts to the fun parts. Those shortcuts also glow in the
//     menus for a while, so the playful screens feel like a reward, not a
//     distraction.
//  3. Bildirim engelleme: when a focus session starts (Android only) the app
//     asks whether to silence notifications (Do Not Disturb, alarms still
//     ring). "Remember my choice" saves it; Settings can change it later.
// =========================================================================
const LAST_TECH_KEY = 'studyWithMe_lastTech_v1';
const DND_PREF_KEY = 'studyWithMe_focusDnd_v1'; // 'ask' | 'always' | 'never'

const flowState = {
  pendingReward: null,
  glowUntil: 0,
  dndPref: 'ask',
  dndSession: false,   // this focus session wants notifications blocked
  dndOn: false         // we turned DND on and have not undone it yet
};
try { const v = localStorage.getItem(DND_PREF_KEY); if (v === 'always' || v === 'never') flowState.dndPref = v; } catch (e) {}

function getLastTechnique() {
  try {
    const id = localStorage.getItem(LAST_TECH_KEY);
    return typeof STUDY_TECHNIQUES !== 'undefined' && STUDY_TECHNIQUES.some(t => t.id === id) ? id : '';
  } catch (e) { return ''; }
}

function setLastTechnique(id) {
  try { localStorage.setItem(LAST_TECH_KEY, id); } catch (e) {}
}

function quickStartTechId() {
  return (typeof getDefaultTechnique === 'function' && getDefaultTechnique()) || getLastTechnique() || 'pomodoro_25_5';
}

function quickStartNow() {
  if (typeof sessionInProgress === 'function' && sessionInProgress()) { toggleTimerStartPause(); return; }
  if (typeof switchMobileTab === 'function' && typeof currentMobileTab !== 'undefined' && currentMobileTab !== 'room') switchMobileTab('room');
  selectTechnique(quickStartTechId(), true);
}

// Daily target: the main exam's target if there is one, else the slider value.
function dailyGoalMinutes() {
  const ex = typeof examDailyTargetMin === 'function' ? examDailyTargetMin() : 0;
  if (ex) return ex;
  return typeof scheduleState !== 'undefined' ? Math.round(scheduleState.dailyGoalHours * 60) : 240;
}

// ---------------------------------------------------------------- QUICK START CARD
function renderQuickStartCard() {
  const els = document.querySelectorAll('[data-quick-start]');
  if (!els.length || typeof STUDY_TECHNIQUES === 'undefined') return;
  const busy = (typeof sessionInProgress === 'function' && sessionInProgress()) || (typeof timerState !== 'undefined' && timerState.countdownActive);
  els.forEach(el => el.classList.toggle('qs-busy', !!busy));
  if (busy) return;
  const tech = STUDY_TECHNIQUES.find(t => t.id === quickStartTechId()) || STUDY_TECHNIQUES[0];
  const today = typeof logMinutesToday === 'function' ? logMinutesToday() : 0;
  const goalMin = dailyGoalMinutes();
  const exam = typeof examPrimary === 'function' ? examPrimary() : null;
  const examChip = exam ? '<button type="button" onclick="openExamGoals()" class="px-2 py-1 rounded-lg bg-warm-900/90 border border-amber-500/40 text-[10px] font-extrabold text-amber-200 truncate">🎯 ' + escapeHtml(exam.name) + ': ' + examDaysLabel(exam) + '</button>' : '';
  const html =
    '<div class="flex items-center gap-2 mb-1.5 min-w-0">' +
      '<button type="button" onclick="openRecords(\'stats\')" class="px-2 py-1 rounded-lg bg-warm-900/90 border border-warm-700 text-[10px] font-bold text-warm-200 shrink-0">📊 Bugün <b class="text-sage-300">' + fmtMinutes(today) + '</b> / ' + fmtMinutes(goalMin) + '</button>' +
      examChip +
    '</div>' +
    '<div class="flex items-stretch gap-1.5">' +
      '<button type="button" onclick="quickStartNow()" class="quick-start-btn flex-1 min-w-0 rounded-2xl bg-sage-600 hover:bg-sage-500 active:scale-[0.99] transition text-white px-3 py-2.5 flex items-center gap-2.5 shadow-xl shadow-black/30 border border-sage-400/50">' +
        '<span class="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl shrink-0">▶</span>' +
        '<span class="min-w-0 text-left"><span class="block text-sm font-extrabold truncate">Tek Tuşla Başla</span>' +
        '<span class="block text-[11px] text-sage-200 truncate">' + tech.icon + ' ' + escapeHtml(tech.shortName) + ' • ' + tech.workMin + ' dk odak</span></span>' +
      '</button>' +
      '<button type="button" onclick="openModal(\'techniques\')" class="w-14 shrink-0 rounded-2xl bg-warm-900/90 border border-warm-700 text-warm-200 text-[10px] font-bold flex flex-col items-center justify-center gap-0.5" title="Tekniği değiştir"><span class="text-base">🔁</span>Değiştir</button>' +
    '</div>';
  els.forEach(el => { el.innerHTML = html; });
}

// ---------------------------------------------------------------- SESSION HOOKS
// Called from startTimerIntervalOnly() when a fresh focus session begins.
function sessionFlowOnFocusStart() {
  flowState.goldAtStart = typeof userCoins !== 'undefined' ? userCoins : 0;
  focusDndOnSessionStart();
}

// Called from handlePhaseComplete() for a completed focus session, before the
// session-end card opens.
// Günlük Oyunlar unlock: any focus session completed today. (The key keeps
// its old name so a day already earned survives the update.)
const DEEP_FOCUS_DAY_KEY = 'studyWithMe_deepFocusDay_v1';
function deepFocusDoneToday() {
  try { return localStorage.getItem(DEEP_FOCUS_DAY_KEY) === dayISO(new Date()); } catch (e) { return false; }
}

function sessionFlowOnComplete(workMin) {
  if (typeof playAvatarAnim === 'function') setTimeout(() => playAvatarAnim('celebrate', { loops: 3 }), 300);
  let gotTickets = typeof ticketEarn === 'function' ? ticketEarn(ticketsForSession(workMin)) : 0;
  if (typeof onlineRoomBonus === 'function') gotTickets += onlineRoomBonus();
  if (typeof petGainFocusXp === 'function') petGainFocusXp(Math.round(workMin / 5));
  try { localStorage.setItem(DEEP_FOCUS_DAY_KEY, dayISO(new Date())); } catch (e) {}
  const goldNow = typeof userCoins !== 'undefined' ? userCoins : 0;
  flowState.pendingReward = {
    tickets: gotTickets,
    ticketFull: typeof ticketState !== 'undefined' && ticketState.tickets >= TICKET_CAP && gotTickets === 0,
    gold: flowState.goldAtStart != null ? Math.max(0, goldNow - flowState.goldAtStart) : 0
  };
  flowState.glowUntil = Date.now() + 10 * 60000;
  applyRewardGlow();
}

function sessionRewardHtml(minutes) {
  const r = flowState.pendingReward;
  flowState.pendingReward = null;
  const chests = typeof ecoState !== 'undefined' ? ecoState.pendingDrops.length : 0;
  if (!r) {
    return '<div class="rounded-xl bg-warm-950/70 border border-warm-800 px-3 py-2 text-[11px] text-warm-300 text-center">Seansı erken bitirdin. Seansı tamamlarsan 🎟️ oyun bileti kazanırsın.</div>';
  }
  const msg = r.tickets > 1 ? 'Tebrikler, ' + r.tickets + ' oyun bileti kazandın!'
    : r.tickets === 1 ? 'Tebrikler, bir oyun bileti kazandın!'
    : r.ticketFull ? 'Bilet kutun dolu, biletlerini kullanabilirsin!' : 'Tebrikler, seansı tamamladın!';
  const chip = (txt, cls) => '<span class="px-2 py-0.5 rounded-full border text-[10px] font-extrabold ' + cls + '">' + txt + '</span>';
  const extras = [];
  if (r.gold > 0) extras.push(chip('🪙 +' + r.gold + ' altın', 'bg-yellow-500/15 border-yellow-500/40 text-yellow-200'));
  if (chests) extras.push('<button type="button" onclick="rewardShortcut(\'chest\')">' + chip('🎁 ' + chests + ' sandık', 'bg-fuchsia-500/15 border-fuchsia-500/40 text-fuchsia-200') + '</button>');
  return '<div class="se-reward flex flex-col items-center gap-1.5 text-center">' +
      '<div class="text-sm sm:text-base font-extrabold text-amber-200 leading-snug">' + msg + '</div>' +
      '<button type="button" onclick="rewardShortcut(\'games\')" class="se-pad w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-3xl" title="Oyun Salonu" aria-label="Oyun Salonu">🎮</button>' +
      (extras.length ? '<div class="flex flex-wrap justify-center gap-1">' + extras.join('') + '</div>' : '') +
    '</div>';
}

function rewardShortcut(action) {
  if (typeof saveSessionNote === 'function') saveSessionNote('break');
  if (action === 'games') openGameHall();
  else if (action === 'chest' && typeof openRoomChestDrop === 'function') { openModal('none'); openRoomChestDrop(); }
  else if (action === 'store') openStore();
  else if (action === 'room') openBuddy('roomUpgrade');
  else if (action === 'avatar') openBuddy('avatar');
}

// "Yeni Seans" on the session-end card: skip the break, start focusing again.
function startNextFocusNow() {
  if (typeof timerState === 'undefined') return;
  if (timerState.phase === 'break') switchTimerPhase();
  else quickStartNow();
}

function applyRewardGlow() {
  const on = Date.now() < flowState.glowUntil;
  document.querySelectorAll('[data-reward-glow]').forEach(el => el.classList.toggle('reward-glow', on));
}
setInterval(applyRewardGlow, 30000);
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-reward-glow]');
  if (t) t.classList.remove('reward-glow');
}, true);

// ---------------------------------------------------------------- BİLDİRİM ENGELLEME
function focusRunningNow() {
  return typeof timerState !== 'undefined' && timerState.running && timerState.phase === 'work';
}

function dndAvailable() {
  try { return !!(window.AndroidNotify && window.AndroidNotify.dndSupported && window.AndroidNotify.dndSupported()); } catch (e) { return false; }
}
function dndHasAccess() {
  try { return !!window.AndroidNotify.hasDndAccess(); } catch (e) { return false; }
}

function setFocusDndPref(v) {
  flowState.dndPref = v === 'always' || v === 'never' ? v : 'ask';
  try { localStorage.setItem(DND_PREF_KEY, flowState.dndPref); } catch (e) {}
  renderFocusDndSetting();
}

function renderFocusDndSetting() {
  document.querySelectorAll('[data-dnd-pref]').forEach(el => { el.value = flowState.dndPref; });
  document.querySelectorAll('[data-dnd-box]').forEach(el => el.classList.toggle('hidden', !dndAvailable()));
}

// Called when a fresh focus session begins.
function focusDndOnSessionStart() {
  flowState.dndSession = false;
  if (!dndAvailable() || flowState.dndPref === 'never') return;
  if (flowState.dndPref === 'always') { focusDndWant(); return; }
  setTimeout(showFocusDndPrompt, 350);
}

function showFocusDndPrompt() {
  if (!focusRunningNow() || typeof appSheet !== 'function') return;
  const body = appSheet('sheetFocusDnd', UI_ICON_BELL_OFF + ' <span>Bildirimler engellensin mi?</span>');
  body.innerHTML =
    '<div class="flex flex-col gap-3 py-1">' +
      '<p class="text-xs text-warm-300 leading-relaxed text-center">Çalışırken telefon “Rahatsız Etmeyin” moduna geçer: bildirimler sessizce bekler, alarmlar yine çalar. Seans bitince eski ayarın geri gelir.</p>' +
      '<label class="flex items-center gap-2 px-3 py-2 rounded-xl bg-warm-950 border border-warm-800 cursor-pointer">' +
        '<input type="checkbox" id="dndRemember" class="w-4 h-4 accent-sage-500" />' +
        '<span class="text-xs font-bold text-warm-100">Seçimimi kalıcı olarak kaydet</span></label>' +
      '<div class="grid grid-cols-2 gap-2">' +
        '<button type="button" onclick="answerFocusDnd(false)" class="' + UI_BTN_GHOST + '">Hayır</button>' +
        '<button type="button" onclick="answerFocusDnd(true)" class="' + UI_BTN_PRIMARY + '"><span class="inline-flex items-center justify-center gap-1.5">' + UI_ICON_BELL_OFF + '<span>Evet, engelle</span></span></button>' +
      '</div>' +
      '<p class="text-[10px] text-warm-500 text-center">Bu tercihi sonra Ayarlar’dan değiştirebilirsin.</p>' +
    '</div>';
}

function answerFocusDnd(yes) {
  const rem = document.getElementById('dndRemember');
  if (rem && rem.checked) setFocusDndPref(yes ? 'always' : 'never');
  closeAppSheet('sheetFocusDnd');
  if (yes) focusDndWant();
}

function focusDndWant() {
  flowState.dndSession = true;
  if (dndHasAccess()) { focusDndSync(); return; }
  const body = appSheet('sheetDndAccess', UI_ICON_BELL_OFF + ' <span>İzin gerekiyor</span>');
  body.innerHTML =
    '<div class="flex flex-col gap-3 py-1 text-center">' +
      '<p class="text-xs text-warm-300 leading-relaxed">Bildirimleri engelleyebilmem için açılacak listede <b class="text-white">Benimle Çalış</b> için “Rahatsız Etmeyin erişimi”ni aç, sonra uygulamaya geri dön.</p>' +
      '<div class="grid grid-cols-2 gap-2">' +
        '<button type="button" onclick="closeAppSheet(\'sheetDndAccess\'); flowState.dndSession = false;" class="' + UI_BTN_GHOST + '">Vazgeç</button>' +
        '<button type="button" onclick="closeAppSheet(\'sheetDndAccess\'); window.AndroidNotify.openDndSettings();" class="' + UI_BTN_PRIMARY + '">⚙️ İzni Aç</button>' +
      '</div></div>';
}

// Keeps DND in line with the session: on while focusing, off when the
// session is paused, finished or stopped.
function focusDndSync() {
  if (!dndAvailable()) return;
  const want = flowState.dndSession && focusRunningNow();
  if (want && !flowState.dndOn) {
    if (!dndHasAccess()) return;
    if (window.AndroidNotify.setFocusDnd(true)) {
      flowState.dndOn = true;
      if (typeof appToast === 'function') appToast('Bildirimler engellendi. Seans bitince açılacak.');
    }
  } else if (!want && flowState.dndOn) {
    window.AndroidNotify.setFocusDnd(false);
    flowState.dndOn = false;
  }
  // A finished focus phase ends the session's choice; the next one asks again.
  if (flowState.dndSession && typeof timerState !== 'undefined' && timerState.phase !== 'work') flowState.dndSession = false;
}
setInterval(focusDndSync, 1500);

// MainActivity calls this from onPause/onResume (e.g. coming back from the
// Android permission screen).
window.onNativeAppVisibility = function (visible) {
  if (visible) setTimeout(focusDndSync, 300);
};
setTimeout(renderFocusDndSetting, 0);
