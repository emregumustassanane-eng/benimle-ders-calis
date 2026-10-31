// =========================================================================
// DERS ETİKETLERİ + SEANS NOTLARI: goals can be tagged with a subject, and
// at the end of a focus session a small "Bu seansta ne yaptın?" card asks
// for the subject, topic and a short note. Notes go to a session log shown
// under the goals list.
// =========================================================================
const SESSION_LOG_KEY = 'studyWithMe_sessionlog_v1';

const STUDY_SUBJECTS = [
  { id: 'mat', name: 'Matematik', icon: '📐', cls: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
  { id: 'tr', name: 'Türkçe', icon: '📝', cls: 'bg-rose-500/20 text-rose-200 border-rose-500/40' },
  { id: 'fen', name: 'Fen Bilimleri', icon: '🔬', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
  { id: 'fiz', name: 'Fizik', icon: '🧲', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40' },
  { id: 'kim', name: 'Kimya', icon: '⚗️', cls: 'bg-teal-500/20 text-teal-200 border-teal-500/40' },
  { id: 'bio', name: 'Biyoloji', icon: '🧬', cls: 'bg-lime-500/20 text-lime-200 border-lime-500/40' },
  { id: 'tar', name: 'Tarih', icon: '🏛️', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
  { id: 'cog', name: 'Coğrafya', icon: '🗺️', cls: 'bg-orange-500/20 text-orange-200 border-orange-500/40' },
  { id: 'edb', name: 'Edebiyat', icon: '📚', cls: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/40' },
  { id: 'ing', name: 'İngilizce', icon: '🇬🇧', cls: 'bg-blue-500/20 text-blue-200 border-blue-500/40' },
  { id: 'sos', name: 'Sosyal', icon: '🌍', cls: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40' },
  { id: 'kod', name: 'Yazılım', icon: '💻', cls: 'bg-violet-500/20 text-violet-200 border-violet-500/40' },
  { id: 'diger', name: 'Diğer', icon: '✨', cls: 'bg-warm-700/40 text-warm-200 border-warm-600' }
];

let sessionLog = [];
try { sessionLog = JSON.parse(localStorage.getItem(SESSION_LOG_KEY) || '[]'); } catch (e) { sessionLog = []; }

function subjectById(id) {
  return STUDY_SUBJECTS.find(s => s.id === id) || null;
}

function subjectChipHtml(id) {
  const s = subjectById(id);
  if (!s) return '';
  return '<span class="shrink-0 px-1.5 py-0.5 rounded-md border text-[9px] font-bold ' + s.cls + '">' + s.icon + ' ' + s.name + '</span>';
}

function subjectOptionsHtml(selected) {
  return '<option value="">🏷️ Ders</option>' + STUDY_SUBJECTS.map(s =>
    '<option value="' + s.id + '"' + (s.id === selected ? ' selected' : '') + '>' + s.icon + ' ' + s.name + '</option>').join('');
}

function escapeHtml(t) {
  return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------------------------------------------------------------- SESSION NOTE CARD
let sessionNoteDraft = null;

function openSessionNoteDialog(minutes) {
  if (minutes < 1) return;
  const lastSubject = sessionLog.length ? sessionLog[0].subject : '';
  sessionNoteDraft = { minutes, subject: lastSubject };
  let dlg = document.getElementById('sessionNoteDialog');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'sessionNoteDialog';
    dlg.className = 'fixed inset-0 z-[85] bg-warm-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-2';
    document.body.appendChild(dlg);
  }
  const openGoals = (typeof studyGoals !== 'undefined' ? studyGoals : []).filter(g => !g.done);
  dlg.classList.remove('hidden');
  dlg.innerHTML =
    '<div class="w-full max-w-md rounded-2xl border border-warm-700 bg-warm-900 shadow-2xl p-3 flex flex-col gap-2 max-h-[92vh] overflow-y-auto">' +
      '<div><div class="text-sm font-extrabold text-white">📓 Bu seansta ne yaptın?</div>' +
      '<div class="text-[11px] text-sage-300">' + minutes + ' dakika odaklandın, harika! 🎉 Kısa bir not bırak.</div></div>' +
      '<div class="flex flex-wrap gap-1" id="sessionNoteSubjects">' + STUDY_SUBJECTS.map(s =>
        '<button type="button" onclick="pickSessionSubject(\'' + s.id + '\')" data-sub="' + s.id + '" class="px-2 py-1 rounded-lg border text-[10px] font-bold ' + s.cls + '">' + s.icon + ' ' + s.name + '</button>').join('') + '</div>' +
      '<input id="sessionNoteTopic" type="text" maxlength="60" placeholder="Konu (ör. Türev, Paragraf, Osmanlı Kuruluş)" class="w-full bg-warm-950 border border-warm-700 rounded-lg px-2 py-1.5 text-xs text-warm-100 placeholder-warm-500 focus:outline-none focus:border-terracotta-500" />' +
      '<textarea id="sessionNoteText" rows="3" maxlength="400" placeholder="Ne yaptın? (ör. 30 soru çözdüm, 4 yanlışımı not aldım)" class="w-full bg-warm-950 border border-warm-700 rounded-lg px-2 py-1.5 text-xs text-warm-100 placeholder-warm-500 focus:outline-none focus:border-terracotta-500 resize-none"></textarea>' +
      (openGoals.length
        ? '<div class="text-[10px] font-bold text-warm-400">Tamamladığın hedefler:</div><div class="flex flex-col gap-1">' + openGoals.map(g =>
          '<label class="flex items-center gap-2 text-xs text-warm-200 bg-warm-950/70 border border-warm-800 rounded-lg px-2 py-1"><input type="checkbox" data-goal="' + g.id + '" class="rounded border-warm-700" />' +
          subjectChipHtml(g.subject) + '<span class="truncate">' + escapeHtml(g.text) + '</span></label>').join('') + '</div>'
        : '') +
      '<div class="flex justify-end gap-1.5 pt-1">' +
        '<button type="button" onclick="closeSessionNoteDialog()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-warm-800 text-warm-300">Atla</button>' +
        '<button type="button" onclick="saveSessionNote()" class="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-sage-600 hover:bg-sage-500 text-white">💾 Kaydet</button>' +
      '</div>' +
    '</div>';
  pickSessionSubject(sessionNoteDraft.subject);
}

function pickSessionSubject(id) {
  if (!sessionNoteDraft) return;
  sessionNoteDraft.subject = id;
  document.querySelectorAll('#sessionNoteSubjects [data-sub]').forEach(b => {
    b.classList.toggle('ring-2', b.dataset.sub === id);
    b.classList.toggle('ring-white', b.dataset.sub === id);
    b.classList.toggle('opacity-50', !!id && b.dataset.sub !== id);
  });
}

function closeSessionNoteDialog() {
  const dlg = document.getElementById('sessionNoteDialog');
  if (dlg) dlg.classList.add('hidden');
  sessionNoteDraft = null;
}

function saveSessionNote() {
  if (!sessionNoteDraft) return;
  const topic = (document.getElementById('sessionNoteTopic').value || '').trim();
  const note = (document.getElementById('sessionNoteText').value || '').trim();
  sessionLog.unshift({ at: Date.now(), minutes: sessionNoteDraft.minutes, subject: sessionNoteDraft.subject || '', topic, note });
  sessionLog = sessionLog.slice(0, 200);
  try { localStorage.setItem(SESSION_LOG_KEY, JSON.stringify(sessionLog)); } catch (e) {}
  document.querySelectorAll('#sessionNoteDialog [data-goal]').forEach(cb => {
    if (cb.checked && typeof toggleStudyGoal === 'function') toggleStudyGoal(Number(cb.dataset.goal));
  });
  closeSessionNoteDialog();
  renderSessionLog();
  if (typeof showToast === 'function') showToast('📓 Seans notun kaydedildi!');
}

function renderSessionLog() {
  const el = document.getElementById('sessionLogList');
  if (!el) return;
  if (!sessionLog.length) {
    el.innerHTML = '<div class="text-[10px] text-warm-500 px-1">Henüz seans notu yok. Bir seans bitince ne yaptığını not edebilirsin.</div>';
    return;
  }
  el.innerHTML = sessionLog.slice(0, 20).map(e => {
    const d = new Date(e.at);
    const when = d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }) + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return '<div class="px-2 py-1 rounded-lg bg-warm-950/70 border border-warm-800/80">' +
      '<div class="flex items-center gap-1.5 min-w-0">' + subjectChipHtml(e.subject) +
      '<span class="text-[11px] font-bold text-warm-100 truncate">' + escapeHtml(e.topic || 'Seans') + '</span>' +
      '<span class="ml-auto shrink-0 text-[9px] text-warm-500">' + when + ' • ' + e.minutes + ' dk</span></div>' +
      (e.note ? '<div class="text-[10px] text-warm-300 mt-0.5 break-words">' + escapeHtml(e.note) + '</div>' : '') +
      '</div>';
  }).join('');
}
