// =========================================================================
// SINAV HEDEFLERİ — YKS, KPSS, LGS, ALES, vize / final haftası...
//  - Each goal has a date (or, for vize/final weeks, a list of courses with
//    their own dates) and a daily study target.
//  - The nearest goal ("ana hedef") drives the countdown card on the home
//    screen, the chip in the room, the Android home-screen widget and the
//    reminder notifications (100/60/30/14/7/3/1 days before + exam morning,
//    plus an evening nudge for the next 7 days).
//  - Today's progress comes from the study log (js/study_log.js).
// =========================================================================
const EXAMS_KEY = 'studyWithMe_exams_v1';
const EXAM_NOTIF_BASE = 3000;
const EXAM_NOTIF_MAX = 40;

// date: only filled where the date is predictable; always shown as "tahmini".
const EXAM_PRESETS = [
  { type: 'yks', name: 'YKS', icon: '🎓', full: 'YKS (TYT + AYT)', date: '2027-06-19', subjects: ['mat', 'tr', 'fiz', 'kim', 'bio', 'tar', 'cog', 'edb'], daily: 300 },
  { type: 'lgs', name: 'LGS', icon: '🏫', full: 'LGS', date: '2027-06-13', subjects: ['mat', 'tr', 'fen', 'ing', 'sos'], daily: 180 },
  { type: 'kpss', name: 'KPSS', icon: '🏛️', full: 'KPSS', subjects: ['tr', 'mat', 'tar', 'cog', 'sos'], daily: 240 },
  { type: 'ales', name: 'ALES', icon: '📊', full: 'ALES', subjects: ['mat', 'tr'], daily: 150 },
  { type: 'dgs', name: 'DGS', icon: '🔁', full: 'DGS', subjects: ['mat', 'tr'], daily: 180 },
  { type: 'yds', name: 'YDS/YÖKDİL', icon: '🇬🇧', full: 'YDS / YÖKDİL', subjects: ['ing'], daily: 120 },
  { type: 'vize', name: 'Vize Haftası', icon: '📝', full: 'Vize Haftası', week: true, daily: 180 },
  { type: 'final', name: 'Final Haftası', icon: '🔥', full: 'Final Haftası', week: true, daily: 240 },
  { type: 'but', name: 'Bütünleme', icon: '🔄', full: 'Bütünleme', week: true, daily: 180 },
  { type: 'ozel', name: 'Özel Hedef', icon: '⭐', full: 'Özel Hedef', daily: 120 }
];

let examGoals = [];
try { examGoals = JSON.parse(localStorage.getItem(EXAMS_KEY) || '[]'); } catch (e) { examGoals = []; }

function examPreset(type) { return EXAM_PRESETS.find(p => p.type === type) || EXAM_PRESETS[EXAM_PRESETS.length - 1]; }

function saveExamGoals() {
  try { localStorage.setItem(EXAMS_KEY, JSON.stringify(examGoals)); } catch (e) {}
  examGoalsChanged();
}

function examGoalsChanged() {
  renderExamGoalCard();
  if (typeof renderQuickStartCard === 'function') renderQuickStartCard();
  scheduleExamNotifications();
  syncExamWidget();
}

// Next upcoming date of an exam (week types: the nearest course still ahead).
function examNextDate(ex) {
  if (ex.courses && ex.courses.length) {
    const ahead = ex.courses.filter(c => c.date && daysUntil(c.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
    if (ahead.length) return { date: ahead[0].date, course: ahead[0].name };
    const last = ex.courses.map(c => c.date).filter(Boolean).sort().pop();
    return { date: last || ex.date, course: null };
  }
  return { date: ex.date, course: null };
}

function examDays(ex) {
  const n = examNextDate(ex);
  return n.date ? daysUntil(n.date) : null;
}

function examDaysLabel(ex) {
  const d = examDays(ex);
  if (d == null) return 'tarih yok';
  if (d < 0) return 'geçti';
  if (d === 0) return 'bugün!';
  if (d === 1) return 'yarın';
  return d + ' gün';
}

function examUpcoming() {
  return examGoals.filter(ex => { const d = examDays(ex); return d != null && d >= 0; })
    .sort((a, b) => examDays(a) - examDays(b));
}

function examPrimary() {
  const up = examUpcoming();
  return up.find(e => e.pinned) || up[0] || null;
}

function recommendDailyMin(type, days) {
  const base = examPreset(type).daily;
  if (days == null) return base;
  if (['vize', 'final', 'but'].includes(type)) return days <= 3 ? base + 60 : base;
  if (days <= 30) return base + 60;
  if (days <= 90) return base + 30;
  if (days > 240) return Math.max(90, base - 90);
  return base;
}

// ---------------------------------------------------------------- HOME CARD
function examRingSvg(pct, size) {
  size = size || 64;
  const r = size / 2 - 6, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return '<svg viewBox="0 0 ' + size + ' ' + size + '" class="shrink-0" style="width:' + size + 'px;height:' + size + 'px">' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#3D332A" stroke-width="7"/>' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (p >= 1 ? '#9AB683' : '#C2703D') + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
    '<text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#F7F3EC" font-size="' + Math.round(size / 4.6) + '" font-weight="800">%' + Math.round(p * 100) + '</text></svg>';
}

function renderExamGoalCard() {
  const el = document.getElementById('examGoalCard');
  if (!el) return;
  const ex = examPrimary();
  if (!ex) {
    el.innerHTML = '<button type="button" onclick="openExamGoals()" class="w-full rounded-2xl border border-dashed border-amber-500/50 bg-amber-500/5 hover:bg-amber-500/10 p-3 flex items-center gap-3 text-left transition">' +
      '<span class="w-11 h-11 rounded-xl bg-amber-500/20 flex items-center justify-center text-2xl shrink-0">🎯</span>' +
      '<span class="min-w-0"><span class="block text-xs font-extrabold text-amber-200">Sınav hedefini ekle</span>' +
      '<span class="block text-[10px] text-warm-400">YKS, KPSS, LGS, vize, final haftası… Geri sayım, günlük hedef ve hatırlatma.</span></span>' +
      '<span class="ml-auto text-amber-300 font-extrabold shrink-0">＋</span></button>';
    return;
  }
  const pre = examPreset(ex.type);
  const next = examNextDate(ex);
  const d = examDays(ex);
  const today = typeof logMinutesToday === 'function' ? logMinutesToday() : 0;
  const target = ex.dailyMin || recommendDailyMin(ex.type, d);
  const week = typeof logMinutesSince === 'function' ? logMinutesSince(7) : 0;
  const others = examUpcoming().filter(e => e.id !== ex.id).slice(0, 2);
  el.innerHTML = '<div class="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-warm-900 via-warm-900 to-amber-950/40 p-2.5 sm:p-3 shadow-xl">' +
    '<div class="flex items-center gap-2.5">' +
      '<div class="shrink-0 w-16 text-center rounded-xl bg-warm-950/80 border border-amber-500/30 py-1.5">' +
        '<div class="text-2xl font-extrabold text-white leading-none font-mono-timer">' + (d === 0 ? '🔥' : d) + '</div>' +
        '<div class="text-[9px] font-bold text-amber-300 mt-0.5">' + (d === 0 ? 'BUGÜN' : 'GÜN KALDI') + '</div></div>' +
      '<div class="flex-1 min-w-0">' +
        '<div class="flex items-center gap-1 min-w-0"><span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 truncate">' + pre.icon + ' ' + escapeHtml(ex.name) + '</span></div>' +
        '<div class="text-[11px] text-warm-200 truncate">' + (next.course ? escapeHtml(next.course) + ' • ' : '') + trDateLabel(next.date, { day: 'numeric', month: 'long', weekday: 'short' }) + (ex.estimated ? ' <span class="text-warm-500">(tahmini)</span>' : '') + '</div>' +
        '<div class="mt-1 h-1.5 rounded-full bg-warm-800 overflow-hidden"><div class="h-full ' + (today >= target ? 'bg-sage-400' : 'bg-terracotta-500') + '" style="width:' + Math.min(100, today / target * 100) + '%"></div></div>' +
        '<div class="flex items-center justify-between text-[10px] text-warm-400 mt-0.5"><span>Bugün <b class="text-warm-100">' + fmtMinutes(today) + '</b> / ' + fmtMinutes(target) + '</span><span>7 gün: ' + fmtMinutes(week) + '</span></div>' +
      '</div>' +
      '<button type="button" onclick="openExamGoals()" class="shrink-0 w-9 h-9 rounded-xl bg-warm-800 hover:bg-warm-700 text-sm" title="Sınav hedefleri">⚙️</button>' +
    '</div>' +
    (others.length ? '<div class="flex gap-1 mt-2 overflow-x-auto">' + others.map(o => '<span class="shrink-0 px-2 py-0.5 rounded-lg bg-warm-950/70 border border-warm-800 text-[10px] text-warm-300">' + examPreset(o.type).icon + ' ' + escapeHtml(o.name) + ': <b class="text-warm-100">' + examDaysLabel(o) + '</b></span>').join('') + '</div>' : '') +
  '</div>';
}

// ---------------------------------------------------------------- MANAGER
function openExamGoals() {
  const body = appSheet('sheetExams', '🎯 Sınav Hedeflerim');
  const list = examGoals.slice().sort((a, b) => (examNextDate(a).date || '9').localeCompare(examNextDate(b).date || '9'));
  body.innerHTML =
    '<div class="flex flex-col gap-2">' +
    (list.length ? list.map(examRowHtml).join('') : '<div class="text-center text-xs text-warm-400 py-3">Henüz hedef yok. Aşağıdan bir sınav seç.</div>') +
    '<div class="' + UI_CARD + '"><div class="text-xs font-extrabold text-white mb-2">➕ Yeni hedef</div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5">' + EXAM_PRESETS.map(p =>
        '<button type="button" onclick="openExamEditor(null, \'' + p.type + '\')" class="rounded-xl bg-warm-900 border border-warm-700 hover:border-amber-400 px-2 py-2 flex flex-col items-center gap-0.5 text-center">' +
        '<span class="text-xl leading-none">' + p.icon + '</span><span class="text-[10px] font-extrabold text-warm-100">' + p.name + '</span></button>').join('') +
      '</div></div>' +
    '<p class="text-[10px] text-warm-500">Bildirimler: sınava 100, 60, 30, 14, 7, 3 ve 1 gün kala sabah, sınav günü sabahı ve son 7 gün her akşam hatırlatma. Android\'de ana ekrana "Sınav Geri Sayımı" widget\'ını ekleyebilirsin.</p>' +
    '</div>';
}

function examRowHtml(ex) {
  const pre = examPreset(ex.type);
  const next = examNextDate(ex);
  const d = examDays(ex);
  const primary = examPrimary();
  return '<div class="' + UI_CARD + ' flex items-center gap-2.5">' +
    '<div class="w-14 shrink-0 text-center"><div class="text-xl font-extrabold text-white font-mono-timer leading-none">' + (d == null ? '–' : d < 0 ? '✓' : d) + '</div><div class="text-[9px] text-warm-400">' + (d != null && d >= 0 ? 'gün' : (d == null ? 'tarih yok' : 'geçti')) + '</div></div>' +
    '<div class="flex-1 min-w-0">' +
      '<div class="text-xs font-extrabold text-white truncate">' + pre.icon + ' ' + escapeHtml(ex.name) + (primary && primary.id === ex.id ? ' <span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px]">ANA HEDEF</span>' : '') + '</div>' +
      '<div class="text-[10px] text-warm-400 truncate">' + (next.date ? trDateLabel(next.date) : 'Tarih seçilmedi') + (next.course ? ' • ' + escapeHtml(next.course) : '') + ' • Günlük ' + fmtMinutes(ex.dailyMin || recommendDailyMin(ex.type, d)) + (ex.notify === false ? ' • 🔕' : ' • 🔔') + '</div>' +
      (ex.courses && ex.courses.length ? '<div class="text-[10px] text-warm-500 truncate">' + ex.courses.length + ' ders: ' + ex.courses.map(c => escapeHtml(c.name)).join(', ') + '</div>' : '') +
    '</div>' +
    '<button type="button" onclick="openExamEditor(\'' + ex.id + '\')" class="w-9 h-9 rounded-xl bg-warm-800 hover:bg-warm-700 shrink-0">✏️</button>' +
  '</div>';
}

let examDraftCourses = [];

function openExamEditor(id, type) {
  const ex = id ? examGoals.find(e => e.id === id) : null;
  const pre = examPreset(ex ? ex.type : type);
  const d = ex ? ex : {
    type: pre.type, name: pre.name, date: pre.date || '', estimated: !!pre.date, dailyMin: 0, notify: true, pinned: false,
    subjects: pre.subjects || [], courses: []
  };
  examDraftCourses = (d.courses || []).map(c => ({ ...c }));
  const days = d.date ? daysUntil(d.date) : null;
  const rec = recommendDailyMin(pre.type, days);
  const body = appSheet('sheetExamEdit', pre.icon + ' ' + (ex ? 'Hedefi Düzenle' : pre.full));
  body.innerHTML =
    '<form onsubmit="saveExamEditor(event, ' + (ex ? '\'' + ex.id + '\'' : 'null') + ', \'' + pre.type + '\')" class="flex flex-col gap-2.5">' +
      '<label class="text-[10px] font-bold text-warm-400">Hedef adı<input id="exName" type="text" maxlength="40" required value="' + escapeHtml(d.name) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
      (pre.week
        ? '<div class="' + UI_CARD + '"><div class="text-[11px] font-extrabold text-white mb-1">📚 Dersler ve sınav tarihleri</div><div id="exCourses" class="flex flex-col gap-1.5"></div>' +
          '<button type="button" onclick="examAddCourse()" class="' + UI_BTN_GHOST + ' w-full mt-1.5">➕ Ders ekle</button></div>'
        : '<label class="text-[10px] font-bold text-warm-400">Sınav tarihi<input id="exDate" type="date" required value="' + (d.date || '') + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
          (pre.date ? '<p class="text-[10px] text-amber-300/90 -mt-1.5">⚠️ Tarih tahminidir. Kesin tarih açıklanınca ÖSYM/MEB takviminden kontrol edip güncelle.</p>' : '')) +
      '<label class="text-[10px] font-bold text-warm-400">Günlük çalışma hedefi: <b id="exDailyLbl" class="text-white">' + fmtMinutes(d.dailyMin || rec) + '</b>' +
        '<input id="exDaily" type="range" min="30" max="600" step="15" value="' + (d.dailyMin || rec) + '" oninput="document.getElementById(\'exDailyLbl\').textContent=fmtMinutes(this.value)" class="w-full accent-sage-500 mt-1" /></label>' +
      '<p class="text-[10px] text-warm-500 -mt-1.5">Öneri: ' + fmtMinutes(rec) + ' (kalan süreye göre). Bu süre ana sayfadaki günlük hedef çubuğuna da yansır.</p>' +
      '<label class="flex items-center gap-2 text-xs text-warm-200"><input id="exNotify" type="checkbox" ' + (d.notify !== false ? 'checked' : '') + ' class="w-4 h-4 accent-sage-500" />🔔 Bu hedef için hatırlatma bildirimleri gönder</label>' +
      '<label class="flex items-center gap-2 text-xs text-warm-200"><input id="exPinned" type="checkbox" ' + (d.pinned ? 'checked' : '') + ' class="w-4 h-4 accent-sage-500" />⭐ Ana hedefim yap (geri sayım ve widget bunu gösterir)</label>' +
      '<div class="flex gap-1.5 pt-1">' +
        (ex ? '<button type="button" onclick="deleteExam(\'' + ex.id + '\', this)" class="' + UI_BTN + ' bg-rose-600/25 text-rose-200 border border-rose-500/40">🗑️ Sil</button>' : '') +
        '<div class="flex-1"></div>' +
        '<button type="button" onclick="closeAppSheet(\'sheetExamEdit\')" class="' + UI_BTN_GHOST + '">Vazgeç</button>' +
        '<button type="submit" class="' + UI_BTN_PRIMARY + '">💾 Kaydet</button>' +
      '</div>' +
    '</form>';
  if (pre.week) { if (!examDraftCourses.length) examDraftCourses.push({ name: '', date: '' }); renderExamCourses(); }
}

function renderExamCourses() {
  const box = document.getElementById('exCourses');
  if (!box) return;
  box.innerHTML = examDraftCourses.map((c, i) =>
    '<div class="flex items-center gap-1.5">' +
      '<input type="text" maxlength="30" placeholder="Ders (ör. Fizik II)" value="' + escapeHtml(c.name) + '" oninput="examDraftCourses[' + i + '].name=this.value" class="' + UI_INPUT.replace('w-full', 'flex-1 min-w-0') + '" />' +
      '<input type="date" value="' + (c.date || '') + '" oninput="examDraftCourses[' + i + '].date=this.value" class="' + UI_INPUT.replace('w-full', 'w-[9.5rem]') + ' shrink-0" />' +
      '<button type="button" onclick="examDraftCourses.splice(' + i + ',1); renderExamCourses()" class="w-8 h-8 rounded-lg bg-warm-800 text-warm-400 shrink-0">✕</button>' +
    '</div>').join('');
}

function examAddCourse() {
  examDraftCourses.push({ name: '', date: '' });
  renderExamCourses();
}

function saveExamEditor(ev, id, type) {
  ev.preventDefault();
  const pre = examPreset(type);
  const courses = examDraftCourses.filter(c => c.name.trim() && c.date).map(c => ({ name: c.name.trim(), date: c.date }));
  if (pre.week && !courses.length) { appToast('En az bir ders ve tarihi ekle'); return; }
  const dateEl = document.getElementById('exDate');
  const date = pre.week ? courses.map(c => c.date).sort()[0] : dateEl.value;
  const pinned = document.getElementById('exPinned').checked;
  const data = {
    type, name: document.getElementById('exName').value.trim() || pre.name,
    date, courses: pre.week ? courses : [],
    dailyMin: Number(document.getElementById('exDaily').value),
    notify: document.getElementById('exNotify').checked,
    pinned
  };
  if (pinned) examGoals.forEach(e => { e.pinned = false; });
  if (id) {
    const ex = examGoals.find(e => e.id === id);
    if (ex) {
      if (ex.date !== data.date) ex.estimated = false;
      Object.assign(ex, data);
    }
  } else {
    examGoals.push(Object.assign({ id: 'x' + Date.now().toString(36), createdAt: Date.now(), estimated: !!(pre.date && pre.date === date) }, data));
  }
  saveExamGoals();
  closeAppSheet('sheetExamEdit');
  openExamGoals();
  appToast('🎯 Hedef kaydedildi');
  if (data.notify && typeof nativeNotificationsAvailable === 'function' && !nativeNotificationsAvailable() && typeof nativeRequestNotificationPermission === 'function') nativeRequestNotificationPermission();
}

function deleteExam(id, btn) {
  if (btn && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Emin misin?'; return; }
  examGoals = examGoals.filter(e => e.id !== id);
  saveExamGoals();
  closeAppSheet('sheetExamEdit');
  openExamGoals();
}

// The daily target of the main exam overrides the "Günlük Hedef" mini bar.
function examDailyTargetMin() {
  const ex = examPrimary();
  return ex ? (ex.dailyMin || recommendDailyMin(ex.type, examDays(ex))) : 0;
}

// ---------------------------------------------------------------- NOTIFICATIONS
function examAt(iso, hh, mm) {
  const d = isoToDate(iso);
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

function scheduleExamNotifications() {
  if (typeof nativeScheduleAt !== 'function') return;
  for (let i = 0; i < EXAM_NOTIF_MAX; i++) nativeCancelId(EXAM_NOTIF_BASE + i);
  const now = Date.now();
  const jobs = [];
  const primary = examPrimary();
  examUpcoming().filter(ex => ex.notify !== false).forEach(ex => {
    const isPrimary = primary && primary.id === ex.id;
    const targets = ex.courses && ex.courses.length
      ? ex.courses.filter(c => daysUntil(c.date) >= 0).map(c => ({ date: c.date, label: c.name + ' (' + ex.name + ')' }))
      : [{ date: ex.date, label: ex.name }];
    const steps = isPrimary ? [100, 60, 30, 14, 7, 3, 1] : [7, 1];
    targets.forEach(t => {
      steps.forEach(n => {
        const day = new Date(isoToDate(t.date).getTime() - n * 86400000);
        jobs.push({
          at: examAt(dayISO(day), n === 1 ? 19 : 9, 0),
          title: n === 1 ? '⏳ Yarın ' + t.label + '!' : '🎯 ' + t.label + '\'ye ' + n + ' gün kaldı',
          body: n === 1 ? 'Son tekrar zamanı: kısa bir seansla özet çıkar, sonra erken uyu. Başaracaksın! 💪' : 'Bugünkü hedefin ' + fmtMinutes(ex.dailyMin || recommendDailyMin(ex.type, n)) + '. Minik dostun masada seni bekliyor 🐾'
        });
      });
      jobs.push({ at: examAt(t.date, 7, 30), title: '🍀 Bugün ' + t.label + ' günü!', body: 'Derin bir nefes al, kahvaltını yap. Emeklerinin karşılığını alma günü. Başarılar!' });
    });
    if (isPrimary) {
      const d = examDays(ex);
      for (let i = 0; i < 7 && i < d; i++) {
        const day = new Date(); day.setDate(day.getDate() + i);
        jobs.push({
          at: examAt(dayISO(day), 20, 30),
          title: '📚 ' + ex.name + '\'ye ' + (d - i) + ' gün',
          body: 'Bugünkü ' + fmtMinutes(ex.dailyMin || recommendDailyMin(ex.type, d - i)) + ' hedefine ulaştın mı? Bir seans daha seriyi sağlamlaştırır.'
        });
      }
    }
  });
  jobs.filter(j => j.at > now + 60000).sort((a, b) => a.at - b.at).slice(0, EXAM_NOTIF_MAX)
    .forEach((j, i) => nativeScheduleAt(EXAM_NOTIF_BASE + i, j.at, j.title, j.body));
}

// ---------------------------------------------------------------- WIDGET
function syncExamWidget() {
  try {
    if (typeof window.AndroidStreakBridge === 'undefined' || !window.AndroidStreakBridge.syncExam) return;
    const ex = examPrimary();
    const today = typeof logMinutesToday === 'function' ? logMinutesToday() : 0;
    if (!ex) { window.AndroidStreakBridge.syncExam('', '', 0, today, dayISO(new Date())); return; }
    const next = examNextDate(ex);
    const label = next.course ? next.course + ' • ' + ex.name : ex.name;
    window.AndroidStreakBridge.syncExam(label, next.date, ex.dailyMin || recommendDailyMin(ex.type, examDays(ex)), today, dayISO(new Date()));
  } catch (e) {}
}

// Study log changed (session saved, record edited): refresh progress views.
function onStudyLogChanged() {
  renderExamGoalCard();
  syncExamWidget();
  if (typeof renderQuickStartCard === 'function') renderQuickStartCard();
  if (typeof updateDailyGoalMiniBar === 'function') updateDailyGoalMiniBar();
}
