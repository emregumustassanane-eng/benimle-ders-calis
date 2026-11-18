// =========================================================================
// ÇALIŞMA KAYITLARI (study log)
//  - Every focus session is recorded automatically when it ends (completed
//    or finished early after >= 1 min). The end-of-session card only adds
//    subject / topic / note to that record, so skipping it loses nothing.
//  - "Kayıtlarım" screen: edit or delete any past session, add time manually.
//  - Statistics: subject donut (week / month), GitHub-style heatmap, most
//    productive hours.
//  - Backup: whole app data as a JSON file or a copy-paste code, restore.
// Manual or edited minutes change the statistics and exam goals, but never
// gold, chests, tickets or the streak (those only come from the real timer).
// =========================================================================
const SESSION_LOG_KEY = 'studyWithMe_sessionlog_v1';
const CUSTOM_SUBJECTS_KEY = 'studyWithMe_customSubjects_v1';

const STUDY_SUBJECTS = [
  { id: 'mat', name: 'Matematik', icon: '📐', hex: '#38bdf8', cls: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
  { id: 'tr', name: 'Türkçe', icon: '📝', hex: '#fb7185', cls: 'bg-rose-500/20 text-rose-200 border-rose-500/40' },
  { id: 'fen', name: 'Fen Bilimleri', icon: '🔬', hex: '#34d399', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
  { id: 'fiz', name: 'Fizik', icon: '🧲', hex: '#818cf8', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40' },
  { id: 'kim', name: 'Kimya', icon: '⚗️', hex: '#2dd4bf', cls: 'bg-teal-500/20 text-teal-200 border-teal-500/40' },
  { id: 'bio', name: 'Biyoloji', icon: '🧬', hex: '#a3e635', cls: 'bg-lime-500/20 text-lime-200 border-lime-500/40' },
  { id: 'tar', name: 'Tarih', icon: '🏛️', hex: '#fbbf24', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
  { id: 'cog', name: 'Coğrafya', icon: '🗺️', hex: '#fb923c', cls: 'bg-orange-500/20 text-orange-200 border-orange-500/40' },
  { id: 'edb', name: 'Edebiyat', icon: '📚', hex: '#e879f9', cls: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/40' },
  { id: 'ing', name: 'İngilizce', icon: '🇬🇧', hex: '#60a5fa', cls: 'bg-blue-500/20 text-blue-200 border-blue-500/40' },
  { id: 'sos', name: 'Sosyal', icon: '🌍', hex: '#facc15', cls: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40' },
  { id: 'kod', name: 'Yazılım', icon: '💻', hex: '#a78bfa', cls: 'bg-violet-500/20 text-violet-200 border-violet-500/40' },
  { id: 'diger', name: 'Diğer', icon: '✨', hex: '#B89A72', cls: 'bg-warm-700/40 text-warm-200 border-warm-600' }
];
const SUBJECT_NONE = { id: '', name: 'Etiketsiz', icon: '•', hex: '#5C4C36' };

let customSubjects = [];
try { customSubjects = JSON.parse(localStorage.getItem(CUSTOM_SUBJECTS_KEY) || '[]'); } catch (e) { customSubjects = []; }
customSubjects.forEach(s => STUDY_SUBJECTS.splice(STUDY_SUBJECTS.length - 1, 0, s));

let sessionLog = [];
try { sessionLog = JSON.parse(localStorage.getItem(SESSION_LOG_KEY) || '[]'); } catch (e) { sessionLog = []; }
// Older saves had no ids / start times.
sessionLog.forEach((e, i) => {
  if (!e.id) e.id = 'l' + (e.at || Date.now()) + '_' + i;
  if (!e.start) e.start = (e.at || Date.now()) - (e.minutes || 0) * 60000;
  if (!e.src) e.src = 'timer';
});

function saveSessionLog() {
  sessionLog.sort((a, b) => b.start - a.start);
  sessionLog = sessionLog.slice(0, 3000);
  try { localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(sessionLog)); } catch (e) {}
  if (typeof onStudyLogChanged === 'function') onStudyLogChanged();
}

function subjectById(id) {
  return STUDY_SUBJECTS.find(s => s.id === id) || null;
}

function subjectChipHtml(id) {
  const s = subjectById(id);
  if (!s) return '';
  const style = s.cls ? '' : ' style="background:' + s.hex + '33;color:' + s.hex + ';border-color:' + s.hex + '66"';
  return '<span class="shrink-0 px-1.5 py-0.5 rounded-md border text-[9px] font-bold ' + (s.cls || '') + '"' + style + '>' + s.icon + ' ' + escapeHtml(s.name) + '</span>';
}

function subjectOptionsHtml(selected) {
  return '<option value="">🏷️ Ders</option>' + STUDY_SUBJECTS.map(s =>
    '<option value="' + s.id + '"' + (s.id === selected ? ' selected' : '') + '>' + s.icon + ' ' + escapeHtml(s.name) + '</option>').join('');
}

function escapeHtml(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function addCustomSubject(name, hex) {
  name = String(name || '').trim().slice(0, 24);
  if (!name) return null;
  const s = { id: 'c_' + Date.now().toString(36), name, icon: '🏷️', hex: hex || '#C2703D' };
  customSubjects.push(s);
  STUDY_SUBJECTS.splice(STUDY_SUBJECTS.length - 1, 0, s);
  try { localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(customSubjects)); } catch (e) {}
  return s;
}

// ---------------------------------------------------------------- RECORDS
let lastSubjectUsed = sessionLog.length ? (sessionLog[0].subject || '') : '';

function logRecordSession(minutes, techId) {
  const end = Date.now();
  const entry = {
    id: 'l' + end.toString(36),
    start: end - minutes * 60000,
    at: end,
    minutes,
    subject: lastSubjectUsed,
    topic: '',
    note: '',
    tech: techId || '',
    src: 'timer'
  };
  sessionLog.unshift(entry);
  saveSessionLog();
  renderSessionLog();
  return entry;
}

function logMinutesOn(iso) {
  return sessionLog.reduce((sum, e) => sum + (dayISO(e.start) === iso ? e.minutes : 0), 0);
}

function logMinutesToday() { return logMinutesOn(dayISO(new Date())); }

function logMinutesSince(daysBack) {
  const from = isoToDate(dayISO(new Date())).getTime() - (daysBack - 1) * 86400000;
  return sessionLog.reduce((s, e) => s + (e.start >= from ? e.minutes : 0), 0);
}

// ---------------------------------------------------------------- SESSION END CARD
// Shown when a focus session ends. The record already exists; this card just
// tags it, and doubles as the reward screen (js/session_flow.js fills the
// reward strip through sessionRewardHtml()).
let sessionNoteDraft = null;

function openSessionNoteDialog(minutes) {
  if (minutes < 1) return;
  const techId = typeof timerState !== 'undefined' ? timerState.activeTechId : '';
  const entry = logRecordSession(minutes, techId);
  sessionNoteDraft = { id: entry.id, minutes, subject: entry.subject };
  let dlg = document.getElementById('sessionNoteDialog');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'sessionNoteDialog';
    dlg.className = 'fixed inset-0 z-[85] flex items-end justify-center p-2';
    dlg.style.background = 'rgba(0,0,0,.25)';
    document.body.appendChild(dlg);
  }
  const openGoals = (typeof studyGoals !== 'undefined' ? studyGoals : []).filter(g => !g.done);
  const reward = typeof sessionRewardHtml === 'function' ? sessionRewardHtml(minutes) : '';
  dlg.classList.remove('hidden');
  dlg.innerHTML =
    '<div class="session-end-card w-full max-w-md rounded-3xl border border-warm-700 bg-warm-900 shadow-2xl p-3 flex flex-col gap-2.5 max-h-[92vh] overflow-y-auto">' +
      '<div class="text-center text-base font-extrabold text-white">' + minutes + ' dk odaklandın 🎉</div>' +
      reward +
      '<details class="se-note rounded-2xl border border-warm-700 bg-warm-950/70 px-3 py-2"><summary class="cursor-pointer select-none text-xs font-extrabold text-warm-100 text-center">📝 Bu seansta ne yaptığını kaydet <span class="text-warm-400 font-bold">(ders, konu, not)</span></summary>' +
      '<div class="mt-2 flex flex-col gap-1.5">' +
      '<div class="flex flex-wrap gap-1" id="sessionNoteSubjects">' + STUDY_SUBJECTS.map(s =>
        '<button type="button" onclick="pickSessionSubject(\'' + s.id + '\')" data-sub="' + s.id + '" class="px-2 py-1 rounded-lg border text-[10px] font-bold ' + (s.cls || '') + '"' +
        (s.cls ? '' : ' style="background:' + s.hex + '33;color:' + s.hex + ';border-color:' + s.hex + '66"') + '>' + s.icon + ' ' + escapeHtml(s.name) + '</button>').join('') + '</div>' +
        '<input id="sessionNoteTopic" type="text" maxlength="60" placeholder="Konu (ör. Türev, Paragraf, Osmanlı Kuruluş)" class="' + UI_INPUT + '" />' +
        '<textarea id="sessionNoteText" rows="2" maxlength="400" placeholder="Ne yaptın? (ör. 30 soru çözdüm, 4 yanlış)" class="' + UI_INPUT + ' resize-none"></textarea>' +
        (openGoals.length
          ? '<div class="text-[10px] font-bold text-warm-400">Tamamladığın hedefler:</div><div class="flex flex-col gap-1">' + openGoals.map(g =>
            '<label class="flex items-center gap-2 text-xs text-warm-200 bg-warm-950/70 border border-warm-800 rounded-lg px-2 py-1"><input type="checkbox" data-goal="' + g.id + '" class="rounded border-warm-700" />' +
            subjectChipHtml(g.subject) + '<span class="truncate">' + escapeHtml(g.text) + '</span></label>').join('') + '</div>'
          : '') +
      '</div></details>' +
      '<div class="grid grid-cols-2 gap-1.5">' +
        '<button type="button" onclick="saveSessionNote(\'break\')" class="' + UI_BTN_PRIMARY + '">☕ Molaya Geç</button>' +
        '<button type="button" onclick="saveSessionNote(\'again\')" class="' + UI_BTN_ACCENT + ' leading-tight">▶ Molasız Yeni Seans</button>' +
      '</div>' +
    '</div>';
  pickSessionSubject(sessionNoteDraft.subject);
}

function pickSessionSubject(id) {
  if (!sessionNoteDraft) return;
  sessionNoteDraft.subject = sessionNoteDraft.subject === id && id ? '' : id;
  const cur = sessionNoteDraft.subject;
  document.querySelectorAll('#sessionNoteSubjects [data-sub]').forEach(b => {
    b.classList.toggle('ring-2', b.dataset.sub === cur);
    b.classList.toggle('ring-white', b.dataset.sub === cur);
    b.classList.toggle('opacity-50', !!cur && b.dataset.sub !== cur);
  });
}

function closeSessionNoteDialog() {
  const dlg = document.getElementById('sessionNoteDialog');
  if (dlg) dlg.classList.add('hidden');
  sessionNoteDraft = null;
}

// next: 'break' (stay on the break that already started) | 'again' (skip the
// break and start the next focus session right away)
function saveSessionNote(next) {
  if (!sessionNoteDraft) return;
  const entry = sessionLog.find(e => e.id === sessionNoteDraft.id);
  const topicEl = document.getElementById('sessionNoteTopic');
  const noteEl = document.getElementById('sessionNoteText');
  if (entry) {
    entry.subject = sessionNoteDraft.subject || '';
    entry.topic = topicEl ? topicEl.value.trim() : '';
    entry.note = noteEl ? noteEl.value.trim() : '';
    lastSubjectUsed = entry.subject;
    saveSessionLog();
  }
  document.querySelectorAll('#sessionNoteDialog [data-goal]').forEach(cb => {
    if (cb.checked && typeof toggleStudyGoal === 'function') toggleStudyGoal(Number(cb.dataset.goal));
  });
  closeSessionNoteDialog();
  renderSessionLog();
  if (next === 'again' && typeof startNextFocusNow === 'function') startNextFocusNow();
}

function sessionLogItemHtml(e, editable) {
  const d = new Date(e.start);
  const when = d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }) + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const tag = e.src === 'manual' ? '<span class="text-[9px] px-1 rounded bg-warm-800 text-warm-400">elle</span>' : (e.edited ? '<span class="text-[9px] px-1 rounded bg-warm-800 text-warm-400">düzenlendi</span>' : '');
  return '<div class="px-2 py-1.5 rounded-lg bg-warm-950/70 border border-warm-800/80">' +
    '<div class="flex items-center gap-1.5 min-w-0">' + (subjectChipHtml(e.subject) || '<span class="text-[9px] text-warm-500">Etiketsiz</span>') +
    '<span class="text-[11px] font-bold text-warm-100 truncate">' + escapeHtml(e.topic || 'Seans') + '</span>' + tag +
    '<span class="ml-auto shrink-0 text-[9px] text-warm-400">' + when + ' • <b class="text-warm-200">' + e.minutes + ' dk</b></span>' +
    (editable ? '<button type="button" onclick="openRecordEditor(\'' + e.id + '\')" class="shrink-0 w-7 h-7 rounded-lg bg-warm-800 hover:bg-warm-700 text-[11px]" title="Düzenle">✏️</button>' : '') +
    '</div>' +
    (e.note ? '<div class="text-[10px] text-warm-300 mt-0.5 break-words">' + escapeHtml(e.note) + '</div>' : '') +
    '</div>';
}

function renderSessionLog() {
  const el = document.getElementById('sessionLogList');
  if (!el) return;
  if (!sessionLog.length) {
    el.innerHTML = '<div class="text-[10px] text-warm-500 px-1">Henüz kayıt yok. Bir seans bitince otomatik kaydedilir.</div>';
    return;
  }
  el.innerHTML = sessionLog.slice(0, 8).map(e => sessionLogItemHtml(e, true)).join('');
}

// ---------------------------------------------------------------- RECORDS SCREEN
let recordsTab = 'list';
let recordsRange = 'week';

function openRecords(tab) {
  if (tab) recordsTab = tab;
  appSheet('sheetRecords', '📊 Kayıtlarım', { wide: true });
  appSheetTabs('sheetRecords', [
    { key: 'list', label: '🗂️ Kayıtlar' },
    { key: 'stats', label: '📈 İstatistik' },
    { key: 'backup', label: '💾 Yedek' }
  ], recordsTab, t => openRecords(t));
  const body = document.querySelector('#sheetRecords .app-sheet-body');
  if (recordsTab === 'list') body.innerHTML = recordsListHtml();
  else if (recordsTab === 'stats') { body.innerHTML = recordsStatsHtml(); }
  else body.innerHTML = recordsBackupHtml();
}

function recordsListHtml() {
  const today = logMinutesToday(), week = logMinutesSince(7);
  const groups = {};
  sessionLog.slice(0, 300).forEach(e => { const k = dayISO(e.start); (groups[k] = groups[k] || []).push(e); });
  const days = Object.keys(groups).sort().reverse();
  return '<div class="grid grid-cols-3 gap-1.5 mb-2">' +
      statTile('Bugün', fmtMinutes(today)) + statTile('Son 7 gün', fmtMinutes(week)) + statTile('Seans', String(sessionLog.length)) +
    '</div>' +
    '<button type="button" onclick="openRecordEditor(null)" class="' + UI_BTN_ACCENT + ' w-full mb-2">➕ Elle Süre Ekle</button>' +
    '<p class="text-[10px] text-warm-500 mb-2">Yanlış kaydedilen bir seansı ✏️ ile düzelt. Elle eklenen ve düzenlenen süreler istatistiklere ve sınav hedefine sayılır; altın, sandık ve seriyi değiştirmez.</p>' +
    (days.length ? days.map(k => {
      const sum = groups[k].reduce((s, e) => s + e.minutes, 0);
      return '<div class="mb-2"><div class="flex items-center justify-between text-[11px] font-extrabold text-warm-300 mb-1 px-1"><span>' + trDateLabel(k, { weekday: 'long', day: 'numeric', month: 'long' }) + '</span><span class="text-sage-300">' + fmtMinutes(sum) + '</span></div>' +
        '<div class="flex flex-col gap-1">' + groups[k].map(e => sessionLogItemHtml(e, true)).join('') + '</div></div>';
    }).join('') : '<div class="text-center text-xs text-warm-500 py-8">Henüz kayıt yok.</div>');
}

function statTile(label, value, sub) {
  return '<div class="rounded-xl bg-warm-950/70 border border-warm-800 px-2 py-1.5 text-center min-w-0"><div class="text-sm sm:text-base font-extrabold text-white truncate">' + value + '</div>' +
    '<div class="text-[9px] text-warm-400 truncate">' + label + '</div>' + (sub ? '<div class="text-[9px] text-sage-300 truncate">' + sub + '</div>' : '') + '</div>';
}

function pad2(n) { return String(n).padStart(2, '0'); }

function openRecordEditor(id) {
  const e = id ? sessionLog.find(x => x.id === id) : null;
  const start = e ? new Date(e.start) : new Date(Date.now() - 25 * 60000);
  const body = appSheet('sheetRecordEdit', e ? '✏️ Seansı Düzenle' : '➕ Elle Süre Ekle');
  body.innerHTML =
    '<form onsubmit="saveRecordEditor(event, ' + (e ? '\'' + e.id + '\'' : 'null') + ')" class="flex flex-col gap-2">' +
      '<div class="grid grid-cols-2 gap-2">' +
        '<label class="text-[10px] font-bold text-warm-400">Tarih<input id="recDate" type="date" required value="' + dayISO(start) + '" max="' + dayISO(new Date()) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
        '<label class="text-[10px] font-bold text-warm-400">Başlangıç saati<input id="recTime" type="time" required value="' + pad2(start.getHours()) + ':' + pad2(start.getMinutes()) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
      '</div>' +
      '<label class="text-[10px] font-bold text-warm-400">Süre (dakika)' +
        '<div class="flex items-center gap-1.5 mt-0.5">' +
          '<button type="button" onclick="bumpRecMin(-5)" class="' + UI_BTN_GHOST + ' w-11">−5</button>' +
          '<input id="recMin" type="number" min="1" max="720" required value="' + (e ? e.minutes : 25) + '" class="' + UI_INPUT + ' text-center text-base font-extrabold" />' +
          '<button type="button" onclick="bumpRecMin(5)" class="' + UI_BTN_GHOST + ' w-11">+5</button>' +
        '</div></label>' +
      '<div class="flex flex-wrap gap-1">' + [15, 25, 45, 50, 60, 90, 120].map(m => '<button type="button" onclick="document.getElementById(\'recMin\').value=' + m + '" class="px-2 py-1 rounded-lg bg-warm-800 text-[10px] font-bold text-warm-200">' + m + ' dk</button>').join('') + '</div>' +
      '<label class="text-[10px] font-bold text-warm-400">Ders<select id="recSubject" class="' + UI_INPUT + ' mt-0.5">' + subjectOptionsHtml(e ? e.subject : lastSubjectUsed) + '</select></label>' +
      '<label class="text-[10px] font-bold text-warm-400">Konu<input id="recTopic" type="text" maxlength="60" value="' + escapeHtml(e ? e.topic : '') + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
      '<label class="text-[10px] font-bold text-warm-400">Not<textarea id="recNote" rows="2" maxlength="400" class="' + UI_INPUT + ' mt-0.5 resize-none">' + escapeHtml(e ? e.note : '') + '</textarea></label>' +
      '<div class="flex gap-1.5 pt-1">' +
        (e ? '<button type="button" onclick="deleteRecord(\'' + e.id + '\')" class="' + UI_BTN + ' bg-rose-600/25 text-rose-200 border border-rose-500/40">🗑️ Sil</button>' : '') +
        '<div class="flex-1"></div>' +
        '<button type="button" onclick="closeAppSheet(\'sheetRecordEdit\')" class="' + UI_BTN_GHOST + '">Vazgeç</button>' +
        '<button type="submit" class="' + UI_BTN_PRIMARY + '">💾 Kaydet</button>' +
      '</div>' +
    '</form>';
}

function bumpRecMin(d) {
  const el = document.getElementById('recMin');
  el.value = Math.max(1, Math.min(720, (Number(el.value) || 0) + d));
}

function saveRecordEditor(ev, id) {
  ev.preventDefault();
  const date = document.getElementById('recDate').value;
  const time = document.getElementById('recTime').value || '12:00';
  const minutes = Math.max(1, Math.min(720, Math.round(Number(document.getElementById('recMin').value) || 0)));
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const start = new Date(y, mo - 1, d, h, mi).getTime();
  if (start > Date.now()) { appToast('Gelecekteki bir zamana kayıt eklenemez'); return; }
  const data = {
    start, at: start + minutes * 60000, minutes,
    subject: document.getElementById('recSubject').value,
    topic: document.getElementById('recTopic').value.trim(),
    note: document.getElementById('recNote').value.trim()
  };
  if (id) {
    const e = sessionLog.find(x => x.id === id);
    if (e) Object.assign(e, data, { edited: true });
  } else {
    sessionLog.unshift(Object.assign({ id: 'm' + Date.now().toString(36), tech: '', src: 'manual' }, data));
  }
  saveSessionLog();
  closeAppSheet('sheetRecordEdit');
  renderSessionLog();
  appToast(id ? '✅ Seans güncellendi' : '✅ ' + minutes + ' dk eklendi');
  if (document.getElementById('sheetRecords') && !document.getElementById('sheetRecords').classList.contains('hidden')) openRecords();
}

function deleteRecord(id) {
  const e = sessionLog.find(x => x.id === id);
  if (!e) return;
  const btn = event && event.target;
  if (btn && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Emin misin? Tekrar dokun'; return; }
  sessionLog = sessionLog.filter(x => x.id !== id);
  saveSessionLog();
  closeAppSheet('sheetRecordEdit');
  renderSessionLog();
  appToast('🗑️ Kayıt silindi');
  if (document.getElementById('sheetRecords') && !document.getElementById('sheetRecords').classList.contains('hidden')) openRecords();
}

// ---------------------------------------------------------------- STATS
function setRecordsRange(r) { recordsRange = r; openRecords('stats'); }

function recordsStatsHtml() {
  const days = recordsRange === 'week' ? 7 : (recordsRange === 'month' ? 30 : 3650);
  const from = isoToDate(dayISO(new Date())).getTime() - (days - 1) * 86400000;
  const inRange = sessionLog.filter(e => e.start >= from);
  const total = inRange.reduce((s, e) => s + e.minutes, 0);
  const activeDays = new Set(inRange.map(e => dayISO(e.start))).size;
  const bySub = {};
  inRange.forEach(e => { bySub[e.subject || ''] = (bySub[e.subject || ''] || 0) + e.minutes; });
  const slices = Object.keys(bySub).map(id => ({ s: subjectById(id) || SUBJECT_NONE, min: bySub[id] })).sort((a, b) => b.min - a.min);

  const rangeBtn = (k, l) => '<button type="button" onclick="setRecordsRange(\'' + k + '\')" class="flex-1 py-1.5 rounded-lg text-[11px] font-extrabold ' + (recordsRange === k ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-300') + '">' + l + '</button>';
  return '<div class="flex gap-1 mb-2">' + rangeBtn('week', 'Bu Hafta (7 gün)') + rangeBtn('month', 'Bu Ay (30 gün)') + rangeBtn('all', 'Tümü') + '</div>' +
    '<div class="grid grid-cols-3 gap-1.5 mb-2">' + statTile('Toplam', fmtMinutes(total)) + statTile('Günlük ort.', fmtMinutes(activeDays ? total / Math.min(days, Math.max(activeDays, 1)) : 0)) + statTile('Aktif gün', String(activeDays)) + '</div>' +
    '<div class="grid md:grid-cols-2 gap-2">' +
      '<div class="' + UI_CARD + '"><div class="text-xs font-extrabold text-white mb-2">🍩 Ders Dağılımı</div>' + donutHtml(slices, total) + '</div>' +
      '<div class="' + UI_CARD + '"><div class="text-xs font-extrabold text-white mb-1">⏰ En Verimli Saatlerin</div>' + hoursChartHtml(inRange) + '</div>' +
    '</div>' +
    '<div class="' + UI_CARD + ' mt-2"><div class="text-xs font-extrabold text-white mb-1">🟩 Çalışma Takvimi (son 20 hafta)</div>' + heatmapHtml(20) + '</div>' +
    '<div class="' + UI_CARD + ' mt-2"><div class="text-xs font-extrabold text-white mb-1">📅 Son 7 Gün</div>' + weekBarsHtml() + '</div>';
}

function donutHtml(slices, total) {
  if (!total) return '<div class="text-[11px] text-warm-500 py-6 text-center">Bu aralıkta kayıt yok.</div>';
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  const arcs = slices.map(sl => {
    const len = sl.min / total * C;
    const a = '<circle cx="70" cy="70" r="' + R + '" fill="none" stroke="' + sl.s.hex + '" stroke-width="22" stroke-dasharray="' + Math.max(0, len - 1.5).toFixed(2) + ' ' + (C - Math.max(0, len - 1.5)).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 70 70)"><title>' + escapeHtml(sl.s.name) + ': ' + fmtMinutes(sl.min) + '</title></circle>';
    off += len;
    return a;
  }).join('');
  return '<div class="flex items-center gap-3">' +
    '<svg viewBox="0 0 140 140" class="w-32 h-32 shrink-0">' + arcs +
      '<text x="70" y="66" text-anchor="middle" fill="#F7F3EC" font-size="15" font-weight="800">' + (total >= 60 ? (total / 60).toFixed(1) + ' sa' : total + ' dk') + '</text>' +
      '<text x="70" y="84" text-anchor="middle" fill="#B89A72" font-size="10">toplam</text></svg>' +
    '<div class="flex-1 min-w-0 flex flex-col gap-1">' + slices.slice(0, 8).map(sl =>
      '<div class="flex items-center gap-1.5 text-[11px] min-w-0"><span class="w-2.5 h-2.5 rounded-sm shrink-0" style="background:' + sl.s.hex + '"></span>' +
      '<span class="truncate text-warm-200">' + sl.s.icon + ' ' + escapeHtml(sl.s.name) + '</span><span class="ml-auto shrink-0 font-bold text-warm-100">' + fmtMinutes(sl.min) + '</span>' +
      '<span class="shrink-0 w-8 text-right text-warm-500">%' + Math.round(sl.min / total * 100) + '</span></div>').join('') + '</div></div>';
}

function hoursChartHtml(entries) {
  const hours = Array(24).fill(0);
  entries.forEach(e => {
    let t = e.start;
    const end = e.start + e.minutes * 60000;
    while (t < end) {
      const h = new Date(t).getHours();
      const nextHour = new Date(t); nextHour.setMinutes(60, 0, 0);
      const slice = Math.min(end, nextHour.getTime()) - t;
      hours[h] += slice / 60000;
      t += slice;
    }
  });
  const max = Math.max(1, ...hours);
  const best = hours.indexOf(Math.max(...hours));
  const bars = hours.map((m, h) => {
    const bh = Math.round(m / max * 70);
    return '<rect x="' + (h * 11 + 1) + '" y="' + (78 - bh) + '" width="9" height="' + Math.max(1, bh) + '" rx="2" fill="' + (h === best && m > 0 ? '#C2703D' : '#7A9169') + '" opacity="' + (m ? 1 : 0.25) + '"><title>' + pad2(h) + ':00 — ' + fmtMinutes(m) + '</title></rect>';
  }).join('');
  const labels = [0, 6, 12, 18, 23].map(h => '<text x="' + (h * 11 + 5) + '" y="92" text-anchor="middle" fill="#9C8257" font-size="8">' + pad2(h) + '</text>').join('');
  return (hours[best] > 0 ? '<div class="text-[11px] text-warm-300 mb-1">En çok <b class="text-terracotta-300">' + pad2(best) + ':00–' + pad2((best + 1) % 24) + ':00</b> arasında çalışıyorsun.</div>' : '<div class="text-[11px] text-warm-500 mb-1">Henüz veri yok.</div>') +
    '<svg viewBox="0 0 264 96" class="w-full h-28">' + bars + labels + '</svg>';
}

function heatmapHtml(weeks) {
  const today = isoToDate(dayISO(new Date()));
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  const start = new Date(today.getTime() - (weeks * 7 - 7 + dow) * 86400000);
  const totals = {};
  sessionLog.forEach(e => { const k = dayISO(e.start); totals[k] = (totals[k] || 0) + e.minutes; });
  const color = m => m <= 0 ? '#2A2420' : m < 30 ? '#3d5232' : m < 90 ? '#51623F' : m < 180 ? '#7A9169' : '#BFD0AC';
  const S = 12;
  let cells = '';
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * 86400000);
      if (date > today) continue;
      const k = dayISO(date), m = totals[k] || 0;
      cells += '<rect x="' + (w * S + 18) + '" y="' + (d * S) + '" width="' + (S - 2) + '" height="' + (S - 2) + '" rx="2" fill="' + color(m) + '"><title>' + trDateLabel(k, { day: 'numeric', month: 'short' }) + ': ' + fmtMinutes(m) + '</title></rect>';
    }
  }
  const dayL = ['Pzt', '', 'Çar', '', 'Cum', '', 'Paz'].map((l, i) => l ? '<text x="0" y="' + (i * S + 9) + '" fill="#9C8257" font-size="7">' + l + '</text>' : '').join('');
  const legend = [0, 20, 60, 120, 200].map((m, i) => '<rect x="' + (i * 12) + '" y="0" width="10" height="10" rx="2" fill="' + color(m) + '"/>').join('');
  return '<div class="overflow-x-auto"><svg viewBox="0 0 ' + (weeks * S + 20) + ' ' + (7 * S) + '" class="w-full min-w-[300px]" style="max-height:120px">' + dayL + cells + '</svg></div>' +
    '<div class="flex items-center justify-end gap-1 text-[9px] text-warm-500 mt-1">Az<svg viewBox="0 0 60 10" class="w-14 h-2.5">' + legend + '</svg>Çok</div>';
}

function weekBarsHtml() {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    out.push({ k: dayISO(d), l: d.toLocaleDateString('tr-TR', { weekday: 'short' }), m: logMinutesOn(dayISO(d)) });
  }
  const goal = typeof dailyGoalMinutes === "function" ? dailyGoalMinutes() : 240;
  const max = Math.max(goal, ...out.map(o => o.m), 1);
  return '<div class="flex items-end gap-1.5 h-28">' + out.map(o =>
    '<div class="flex-1 flex flex-col items-center justify-end h-full gap-0.5"><span class="text-[9px] text-warm-300">' + (o.m ? fmtMinutes(o.m) : '') + '</span>' +
    '<div class="w-full rounded-t-md ' + (o.m >= goal ? 'bg-sage-400' : 'bg-terracotta-500/80') + '" style="height:' + Math.max(2, o.m / max * 80) + '%"></div>' +
    '<span class="text-[9px] text-warm-500">' + o.l + '</span></div>').join('') + '</div>' +
    '<div class="text-[9px] text-warm-500 mt-1">Yeşil: günlük hedefe (' + fmtMinutes(goal) + ') ulaşılan gün</div>';
}

// ---------------------------------------------------------------- BACKUP
const BACKUP_KEY_PREFIXES = ['studyWithMe_', 'bg_'];

function collectBackup() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (BACKUP_KEY_PREFIXES.some(p => k.startsWith(p))) data[k] = localStorage.getItem(k);
  }
  return { app: 'benimle-ders-calis', v: 1, at: new Date().toISOString(), data };
}

function backupToCode(obj) {
  return 'BDC1:' + btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
}

function codeToBackup(text) {
  text = String(text || '').trim();
  if (text.startsWith('BDC1:')) text = decodeURIComponent(escape(atob(text.slice(5))));
  const obj = JSON.parse(text);
  if (!obj || obj.app !== 'benimle-ders-calis' || !obj.data) throw new Error('bad');
  return obj;
}

function recordsBackupHtml() {
  const b = collectBackup();
  const size = Math.round(JSON.stringify(b).length / 1024);
  let last = '';
  try { last = localStorage.getItem('studyWithMe_lastBackup_v1') || ''; } catch (e) {}
  return '<div class="flex flex-col gap-2">' +
    '<div class="' + UI_CARD + '">' +
      '<div class="text-xs font-extrabold text-white">💾 Tek Tuşla Yedekle</div>' +
      '<p class="text-[11px] text-warm-400 mt-0.5 mb-2">Kayıtların, avatarın, odan, evcil hayvanların, altınların ve ayarların tek dosyada (' + size + ' KB). ' + (last ? 'Son yedek: ' + new Date(last).toLocaleString('tr-TR') : 'Henüz yedek almadın.') + '</p>' +
      '<div class="grid grid-cols-2 gap-1.5">' +
        '<button type="button" onclick="exportBackupFile()" class="' + UI_BTN_PRIMARY + '">📁 JSON Dosyası</button>' +
        '<button type="button" onclick="exportBackupCode()" class="' + UI_BTN_ACCENT + '">🔑 Kod Olarak Kopyala</button>' +
      '</div>' +
    '</div>' +
    '<div class="' + UI_CARD + '">' +
      '<div class="text-xs font-extrabold text-white">☁️ Bulut Yedeği</div>' +
      '<p class="text-[11px] text-warm-400 mt-0.5 mb-2">Çevrimiçi hesabın açılınca verilerin otomatik olarak buluta yedeklenecek ve başka cihazdan girince geri gelecek.</p>' +
      '<button type="button" disabled class="' + UI_BTN_GHOST + ' w-full opacity-60 cursor-not-allowed">☁️ Buluta Yedekle (yakında)</button>' +
    '</div>' +
    '<div class="' + UI_CARD + '">' +
      '<div class="text-xs font-extrabold text-white">♻️ Yedeği Geri Yükle</div>' +
      '<p class="text-[11px] text-warm-400 mt-0.5 mb-2">Bu cihazdaki veriler yedektekilerle değiştirilir.</p>' +
      '<textarea id="restoreCodeInput" rows="3" placeholder="Yedek kodunu (BDC1:...) veya JSON içeriğini buraya yapıştır" class="' + UI_INPUT + ' resize-none font-mono text-[10px]"></textarea>' +
      '<div class="grid grid-cols-2 gap-1.5 mt-1.5">' +
        '<label class="' + UI_BTN_GHOST + ' text-center cursor-pointer">📂 Dosya Seç<input type="file" accept=".json,application/json,text/plain" onchange="restoreFromFile(event)" class="hidden" /></label>' +
        '<button type="button" onclick="restoreFromText()" class="' + UI_BTN_ACCENT + '">♻️ Geri Yükle</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function markBackupDone() {
  try { localStorage.setItem('studyWithMe_lastBackup_v1', new Date().toISOString()); } catch (e) {}
}

function exportBackupFile() {
  const b = collectBackup();
  if (shareOrDownloadText('benimle-ders-calis-yedek-' + dayISO(new Date()) + '.json', JSON.stringify(b, null, 1))) {
    markBackupDone();
    appToast('💾 Yedek hazır');
  }
}

function exportBackupCode() {
  copyText(backupToCode(collectBackup()), '🔑 Yedek kodu kopyalandı. Notlarına veya kendine mesaj olarak kaydet.');
  markBackupDone();
}

function restoreFromText() {
  const el = document.getElementById('restoreCodeInput');
  applyBackupText(el ? el.value : '');
}

function restoreFromFile(ev) {
  const f = ev.target.files && ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => applyBackupText(r.result);
  r.readAsText(f);
}

function applyBackupText(text) {
  let obj;
  if (!String(text || '').trim() && window.__pendingRestore) obj = window.__pendingRestore;
  else {
    try { obj = codeToBackup(text); } catch (e) { appToast('❌ Bu geçerli bir yedek değil'); return; }
  }
  const btn = document.querySelector('#sheetRecords [onclick="restoreFromText()"]');
  if (btn && !btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = '⚠️ Emin misin? Tekrar dokun'; window.__pendingRestore = obj; return; }
  obj = window.__pendingRestore || obj;
  try {
    const remove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (BACKUP_KEY_PREFIXES.some(p => k.startsWith(p))) remove.push(k);
    }
    remove.forEach(k => localStorage.removeItem(k));
    Object.keys(obj.data).forEach(k => localStorage.setItem(k, obj.data[k]));
  } catch (e) { appToast('❌ Geri yükleme başarısız'); return; }
  appToast('✅ Yedek yüklendi, uygulama yenileniyor…');
  setTimeout(() => location.reload(), 900);
}
