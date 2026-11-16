// =========================================================================
// SEANS AKIŞI
//  1. Tek tuşla başla: the room shows one big "start" card using the default
//     technique, or else the one used last time. No menu in between.
//  2. Ödül anı: when a focus session completes, the session-end card (see
//     js/study_log.js) shows what was earned (tickets, gold, chest, deep-focus
//     bonus) with shortcuts to the fun parts. Those shortcuts also glow in the
//     menus for a while, so the playful screens feel like a reward, not a
//     distraction.
//  3. Derin Odak (strict mode): leaving the app during a focus session for
//     more than a few seconds burns the deep-focus bonus and makes the pet
//     sad. Locking the phone screen does not count (Android reports it).
// =========================================================================
const LAST_TECH_KEY = 'studyWithMe_lastTech_v1';
const STRICT_KEY = 'studyWithMe_strict_v1';
const DEEP_FOCUS_GRACE_SEC = 10;

const flowState = {
  strict: true,
  deepBroken: false,
  awaySince: 0,
  pendingReward: null,
  glowUntil: 0
};
try { flowState.strict = localStorage.getItem(STRICT_KEY) !== '0'; } catch (e) {}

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
  flowState.deepBroken = false;
  flowState.awaySince = 0;
  flowState.goldAtStart = typeof userCoins !== 'undefined' ? userCoins : 0;
}

// Called from handlePhaseComplete() for a completed focus session, before the
// session-end card opens.
// Günlük Oyunlar unlock: a Derin Odak session completed today.
const DEEP_FOCUS_DAY_KEY = 'studyWithMe_deepFocusDay_v1';
function deepFocusDoneToday() {
  try { return localStorage.getItem(DEEP_FOCUS_DAY_KEY) === dayISO(new Date()); } catch (e) { return false; }
}

function sessionFlowOnComplete(workMin) {
  if (typeof playAvatarAnim === 'function') setTimeout(() => playAvatarAnim('celebrate', { loops: 3 }), 300);
  let gotTickets = typeof ticketEarn === 'function' ? ticketEarn(ticketsForSession(workMin)) : 0;
  if (typeof onlineRoomBonus === 'function') gotTickets += onlineRoomBonus();
  let deepBonus = 0;
  if (flowState.strict && !flowState.deepBroken) {
    deepBonus = Math.max(5, Math.round(workMin));
    if (typeof ecoAddGold === 'function') ecoAddGold(deepBonus);
    if (typeof petGainFocusXp === 'function') petGainFocusXp(Math.round(workMin / 5));
    try { localStorage.setItem(DEEP_FOCUS_DAY_KEY, dayISO(new Date())); } catch (e) {}
  }
  const goldNow = typeof userCoins !== 'undefined' ? userCoins : 0;
  flowState.pendingReward = {
    tickets: gotTickets,
    ticketFull: typeof ticketState !== 'undefined' && ticketState.tickets >= TICKET_CAP && gotTickets === 0,
    gold: flowState.goldAtStart != null ? Math.max(0, goldNow - flowState.goldAtStart) : 0,
    deepBonus,
    deepBroken: flowState.strict && flowState.deepBroken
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
  const item = (icon, label, cls) => '<div class="flex flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 border ' + cls + '"><span class="text-lg leading-none">' + icon + '</span><span class="text-[10px] font-extrabold leading-tight text-center">' + label + '</span></div>';
  const items = [];
  items.push(r.tickets > 0 ? item('🎟️', '+' + r.tickets + ' bilet', 'bg-amber-500/15 border-amber-500/40 text-amber-200')
    : item('🎟️', r.ticketFull ? 'Bilet kutun dolu' : 'Bilet yok', 'bg-warm-800/60 border-warm-700 text-warm-300'));
  if (r.gold > 0) items.push(item('🪙', '+' + r.gold + ' altın', 'bg-yellow-500/15 border-yellow-500/40 text-yellow-200'));
  if (r.deepBonus) items.push(item('🧘', 'Derin Odak +' + r.deepBonus, 'bg-sage-500/15 border-sage-500/40 text-sage-200'));
  else if (r.deepBroken) items.push(item('💨', 'Derin Odak yandı', 'bg-rose-500/10 border-rose-500/30 text-rose-200'));
  if (chests) items.push(item('🎁', chests + ' sandık', 'bg-fuchsia-500/15 border-fuchsia-500/40 text-fuchsia-200'));
  const shortcut = (icon, label, action) => '<button type="button" onclick="rewardShortcut(\'' + action + '\')" class="flex-1 min-w-0 py-1.5 rounded-lg bg-warm-800 hover:bg-warm-700 text-[10px] font-bold text-warm-100 flex flex-col items-center gap-0.5"><span class="text-base leading-none">' + icon + '</span>' + label + '</button>';
  return '<div class="grid gap-1.5" style="grid-template-columns:repeat(' + items.length + ',minmax(0,1fr))">' + items.join('') + '</div>' +
    '<div class="text-[10px] font-bold text-warm-400 text-center">Ödül zamanı! Molanda bunlarla ilgilenebilirsin:</div>' +
    '<div class="flex gap-1">' +
      shortcut('🎮', 'Oyunlar', 'games') +
      (chests ? shortcut('🎁', 'Sandık Aç', 'chest') : shortcut('🛍️', 'Mağaza', 'store')) +
      shortcut('🛋️', 'Oda', 'room') +
      shortcut('🧑‍🎨', 'Avatar', 'avatar') +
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

// ---------------------------------------------------------------- DEEP FOCUS
function setStrictMode(on) {
  flowState.strict = !!on;
  try { localStorage.setItem(STRICT_KEY, on ? '1' : '0'); } catch (e) {}
  renderStrictToggle();
}

function renderStrictToggle() {
  document.querySelectorAll('[data-strict-toggle]').forEach(el => { el.checked = flowState.strict; });
}

function deepFocusLeft() {
  if (!flowState.strict || !focusRunningNow()) return;
  if (!flowState.awaySince) flowState.awaySince = Date.now();
}

function deepFocusBack() {
  if (!flowState.awaySince) return;
  const away = (Date.now() - flowState.awaySince) / 1000;
  flowState.awaySince = 0;
  if (!flowState.strict || !focusRunningNow() || away < DEEP_FOCUS_GRACE_SEC || flowState.deepBroken) return;
  flowState.deepBroken = true;
  const pet = typeof petState !== 'undefined' && petState.customName ? petState.customName : 'Minik dostun';
  const bubble = document.getElementById('avatarBubbleText');
  if (bubble) bubble.textContent = '"🥺 ' + pet + ' üzüldü: uygulamadan çıktın, bu seansın Derin Odak bonusu yandı. Sayaç devam ediyor, pes etmek yok!"';
  if (typeof appToast === 'function') appToast('💨 Derin Odak bonusu yandı (' + Math.round(away) + ' sn dışarıdaydın)', 3500);
}

function focusRunningNow() {
  return typeof timerState !== 'undefined' && timerState.running && timerState.phase === 'work';
}

document.addEventListener('visibilitychange', () => {
  if (typeof window.AndroidStreakBridge !== 'undefined') return; // Android reports it natively (screen-off aware)
  if (document.hidden) deepFocusLeft(); else deepFocusBack();
});

// MainActivity calls this from onPause/onResume. interactive=false means the
// screen was turned off, which is fine while studying.
window.onNativeAppVisibility = function (visible, interactive) {
  if (!visible && interactive) deepFocusLeft();
  else if (visible) deepFocusBack();
};
