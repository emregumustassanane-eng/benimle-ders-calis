// =========================================================================
// BAŞARIMLAR (achievements): counters are bumped from hooks around the app
// via achTrack(stat); every bump re-checks the list, unlocks what's reached,
// pays the coin reward and shows a small celebration card.
// =========================================================================
const ACH_KEY = 'studyWithMe_achievements_v1';

let achState = {
  unlocked: {},
  stats: {
    sessions: 0, focusMin: 0, longSessions: 0, earlyBird: 0, nightOwl: 0, weekend: 0,
    sessionsToday: 0, bestDay: 0, todayISO: null, techniques: [],
    roomBuys: 0, roomEdits: 0, avatarEdits: 0,
    petPets: 0, petCare: 0, petSkins: 0, petNames: 0,
    gamesOpened: 0, gamesWon: 0, wordWins: 0, wordFast: 0, goalsDone: 0
  }
};

const ACH_CATEGORIES = [
  { key: 'study', label: 'Çalışma', icon: '📚' },
  { key: 'streak', label: 'Seri', icon: '🔥' },
  { key: 'room', label: 'Oda & Avatar', icon: '🛋️' },
  { key: 'pet', label: 'Evcil Hayvan', icon: '🐾' },
  { key: 'games', label: 'Oyunlar', icon: '🎮' },
  { key: 'goals', label: 'Hedefler', icon: '📌' }
];

const streakDays = () => (typeof streakState !== 'undefined' ? streakState.days : 0);

const ACHIEVEMENTS = [
  { id: 'first_session', cat: 'study', icon: '🌱', name: 'İlk Adım', desc: 'İlk çalışma seansını tamamla.', stat: 'sessions', goal: 1, reward: 100 },
  { id: 'sessions_5', cat: 'study', icon: '🔆', name: 'Isınma Turu', desc: '5 çalışma seansı tamamla.', stat: 'sessions', goal: 5, reward: 150 },
  { id: 'sessions_25', cat: 'study', icon: '🎯', name: 'Odak Ustası', desc: '25 çalışma seansı tamamla.', stat: 'sessions', goal: 25, reward: 400 },
  { id: 'sessions_100', cat: 'study', icon: '💯', name: 'Yüzlük Kulüp', desc: '100 çalışma seansı tamamla.', stat: 'sessions', goal: 100, reward: 1500 },
  { id: 'focus_60', cat: 'study', icon: '⏳', name: 'İlk Saat', desc: 'Toplam 1 saat odaklan.', stat: 'focusMin', goal: 60, reward: 150 },
  { id: 'focus_600', cat: 'study', icon: '🕰️', name: '10 Saatlik Emek', desc: 'Toplam 10 saat odaklan.', stat: 'focusMin', goal: 600, reward: 500 },
  { id: 'focus_3000', cat: 'study', icon: '🦉', name: 'Bilgelik Yolu', desc: 'Toplam 50 saat odaklan.', stat: 'focusMin', goal: 3000, reward: 1500 },
  { id: 'focus_6000', cat: 'study', icon: '👑', name: 'Yüz Saat Efsanesi', desc: 'Toplam 100 saat odaklan.', stat: 'focusMin', goal: 6000, reward: 3000 },
  { id: 'long_session', cat: 'study', icon: '🤿', name: 'Derin Dalış', desc: '50 dakika veya daha uzun bir seansı bitir.', stat: 'longSessions', goal: 1, reward: 250 },
  { id: 'four_in_day', cat: 'study', icon: '🍅', name: 'Pomodoro Maratonu', desc: 'Bir günde 4 seans tamamla.', stat: 'bestDay', goal: 4, reward: 300 },
  { id: 'early_bird', cat: 'study', icon: '🌅', name: 'Erkenci Kuş', desc: 'Sabah 08:00\'den önce bir seans bitir.', stat: 'earlyBird', goal: 1, reward: 200 },
  { id: 'night_owl', cat: 'study', icon: '🌙', name: 'Gece Kuşu', desc: 'Saat 23:00\'ten sonra bir seans bitir.', stat: 'nightOwl', goal: 1, reward: 200 },
  { id: 'weekend', cat: 'study', icon: '🏖️', name: 'Hafta Sonu Savaşçısı', desc: 'Hafta sonu bir seans tamamla.', stat: 'weekend', goal: 1, reward: 150 },
  { id: 'techniques_3', cat: 'study', icon: '🧭', name: 'Teknik Kaşifi', desc: '3 farklı çalışma tekniği dene.', progress: () => achState.stats.techniques.length, goal: 3, reward: 200 },

  { id: 'streak_3', cat: 'streak', icon: '🔥', name: 'Kıvılcım', desc: '3 günlük çalışma serisi yap.', progress: streakDays, goal: 3, reward: 150 },
  { id: 'streak_7', cat: 'streak', icon: '🔥', name: 'Bir Haftalık Zincir', desc: '7 günlük seri yap.', progress: streakDays, goal: 7, reward: 400 },
  { id: 'streak_14', cat: 'streak', icon: '☄️', name: 'İki Hafta Kesintisiz', desc: '14 günlük seri yap.', progress: streakDays, goal: 14, reward: 800 },
  { id: 'streak_30', cat: 'streak', icon: '🌋', name: 'Aylık Alışkanlık', desc: '30 günlük seri yap.', progress: streakDays, goal: 30, reward: 2000 },
  { id: 'streak_100', cat: 'streak', icon: '🏆', name: 'Durdurulamaz', desc: '100 günlük seri yap.', progress: streakDays, goal: 100, reward: 5000 },

  { id: 'room_edit', cat: 'room', icon: '🪴', name: 'Kendi Köşem', desc: 'Odanda bir şeyi değiştir.', stat: 'roomEdits', goal: 1, reward: 50 },
  { id: 'room_buy', cat: 'room', icon: '🏠', name: 'Yeni Ev Sahibi', desc: 'Odan için ilk eşyayı satın al.', stat: 'roomBuys', goal: 1, reward: 100 },
  { id: 'room_buys_10', cat: 'room', icon: '🛋️', name: 'Dekorasyon Tutkunu', desc: 'Odan için 10 eşya satın al.', stat: 'roomBuys', goal: 10, reward: 500 },
  { id: 'room_buys_30', cat: 'room', icon: '📐', name: 'İç Mimar', desc: 'Odan için 30 eşya satın al.', stat: 'roomBuys', goal: 30, reward: 1500 },
  { id: 'avatar_edit', cat: 'room', icon: '🪞', name: 'Yeni Ben', desc: 'Avatarında bir şeyi değiştir.', stat: 'avatarEdits', goal: 1, reward: 50 },
  { id: 'avatar_edits_20', cat: 'room', icon: '💇', name: 'Stil İkonu', desc: 'Avatarında 20 değişiklik yap.', stat: 'avatarEdits', goal: 20, reward: 250 },

  { id: 'pet_love', cat: 'pet', icon: '💕', name: 'Pati Dostu', desc: 'Masadaki dostunu 10 kez sev.', stat: 'petPets', goal: 10, reward: 100 },
  { id: 'pet_love_100', cat: 'pet', icon: '💖', name: 'Sevgi Pıtırcığı', desc: 'Masadaki dostunu 100 kez sev.', stat: 'petPets', goal: 100, reward: 500 },
  { id: 'pet_care', cat: 'pet', icon: '🍎', name: 'Özenli Bakıcı', desc: 'Evcil hayvanını 10 kez besle/oyna/eğit.', stat: 'petCare', goal: 10, reward: 200 },
  { id: 'pet_skin', cat: 'pet', icon: '🎀', name: 'Moda Pati', desc: 'Bir evcil hayvan kostümü satın al.', stat: 'petSkins', goal: 1, reward: 150 },
  { id: 'pet_name', cat: 'pet', icon: '🏷️', name: 'İsim Babası', desc: 'Evcil hayvanına yeni bir isim ver.', stat: 'petNames', goal: 1, reward: 50 },

  { id: 'game_first', cat: 'games', icon: '🕹️', name: 'Mola Keyfi', desc: 'Bir mola oyunu aç.', stat: 'gamesOpened', goal: 1, reward: 50 },
  { id: 'game_wins_10', cat: 'games', icon: '🥇', name: 'Oyun Canavarı', desc: 'Mola oyunlarında 10 kez kazan.', stat: 'gamesWon', goal: 10, reward: 400 },
  { id: 'word_first', cat: 'games', icon: '🔤', name: 'Kelime Avcısı', desc: 'Günün kelimesini bul.', stat: 'wordWins', goal: 1, reward: 150 },
  { id: 'word_5', cat: 'games', icon: '📖', name: 'Sözlük Kurdu', desc: 'Günün kelimesini 5 kez bul.', stat: 'wordWins', goal: 5, reward: 400 },
  { id: 'word_fast', cat: 'games', icon: '⚡', name: 'Keskin Zeka', desc: 'Günün kelimesini en fazla 2 denemede bul.', stat: 'wordFast', goal: 1, reward: 500 },

  { id: 'goal_done', cat: 'goals', icon: '✅', name: 'Hedef Avcısı', desc: 'Bir çalışma hedefini tamamla.', stat: 'goalsDone', goal: 1, reward: 50 },
  { id: 'goals_10', cat: 'goals', icon: '📋', name: 'Liste Canavarı', desc: '10 çalışma hedefi tamamla.', stat: 'goalsDone', goal: 10, reward: 300 }
];

function loadAchievements() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACH_KEY) || 'null');
    if (saved) {
      achState.unlocked = saved.unlocked || {};
      achState.stats = { ...achState.stats, ...(saved.stats || {}) };
    }
  } catch (e) {}
}

function saveAchievements() {
  try { localStorage.setItem(ACH_KEY, JSON.stringify(achState)); } catch (e) {}
}

function achProgress(a) {
  return a.progress ? a.progress() : (achState.stats[a.stat] || 0);
}

function achTodayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function achTrack(stat, amount = 1) {
  if (typeof achState.stats[stat] === 'number') achState.stats[stat] += amount;
  saveAchievements();
  achCheckAll();
}

// Called when a work session ends at (or past) 95% of its length.
function achOnSessionComplete(workMin) {
  const st = achState.stats, now = new Date(), today = achTodayISO();
  if (st.todayISO !== today) { st.todayISO = today; st.sessionsToday = 0; }
  st.sessions++;
  st.sessionsToday++;
  st.bestDay = Math.max(st.bestDay, st.sessionsToday);
  if (workMin >= 50) st.longSessions++;
  if (now.getHours() < 8) st.earlyBird++;
  if (now.getHours() >= 23) st.nightOwl++;
  if (now.getDay() === 0 || now.getDay() === 6) st.weekend++;
  saveAchievements();
  achCheckAll();
}

function achNoteTechnique(techId) {
  if (!achState.stats.techniques.includes(techId)) {
    achState.stats.techniques.push(techId);
    saveAchievements();
    achCheckAll();
  }
}

function achCheckAll() {
  const fresh = ACHIEVEMENTS.filter(a => !achState.unlocked[a.id] && achProgress(a) >= a.goal);
  if (!fresh.length) return;
  fresh.forEach(a => { achState.unlocked[a.id] = achTodayISO(); });
  saveAchievements();
  const reward = fresh.reduce((sum, a) => sum + a.reward, 0);
  if (typeof userCoins !== 'undefined') {
    userCoins += reward;
    if (typeof updateCoinDisplays === 'function') updateCoinDisplays();
  }
  fresh.forEach((a, i) => setTimeout(() => showAchievementCard(a), i * 1800));
  if (document.hidden && typeof nativeNotifyAchievement === 'function') nativeNotifyAchievement(fresh[0].name);
  const modal = document.getElementById('modalAchievements');
  if (modal && !modal.classList.contains('hidden')) renderAchievementsModal();
}

function showAchievementCard(a) {
  let card = document.getElementById('achievementPopup');
  if (!card) {
    card = document.createElement('div');
    card.id = 'achievementPopup';
    card.className = 'fixed left-1/2 top-3 z-[80] -translate-x-1/2 w-[min(92vw,340px)] rounded-2xl border-2 border-yellow-400/80 bg-warm-900/95 backdrop-blur-md shadow-2xl px-3 py-2 flex items-center gap-3 transition-all duration-500 opacity-0 -translate-y-4 pointer-events-none';
    document.body.appendChild(card);
  }
  card.innerHTML = '<div class="w-11 h-11 rounded-xl bg-yellow-500/20 border border-yellow-400/60 flex items-center justify-center text-2xl shrink-0">' + a.icon + '</div>' +
    '<div class="min-w-0"><div class="text-[10px] font-extrabold uppercase tracking-wider text-yellow-300">🏆 Başarım Açıldı!</div>' +
    '<div class="text-sm font-extrabold text-white truncate">' + a.name + '</div>' +
    '<div class="text-[10px] text-warm-300 truncate">' + a.desc + ' • <span class="text-yellow-300 font-bold">+' + a.reward + ' 🪙</span></div></div>';
  requestAnimationFrame(() => { card.classList.remove('opacity-0', '-translate-y-4'); });
  if (typeof playSoftChime === 'function') { playSoftChime(659.25, 0.15); setTimeout(() => playSoftChime(880, 0.2), 140); }
  clearTimeout(card._hide);
  card._hide = setTimeout(() => card.classList.add('opacity-0', '-translate-y-4'), 3400);
}

let achFilter = 'all';

function renderAchievementsModal() {
  const body = document.getElementById('achievementsBody');
  if (!body) return;
  const total = ACHIEVEMENTS.length, done = ACHIEVEMENTS.filter(a => achState.unlocked[a.id]).length;
  const summary = document.getElementById('achievementsSummary');
  if (summary) summary.textContent = done + ' / ' + total;
  const chips = [{ key: 'all', label: 'Tümü', icon: '🏆' }].concat(ACH_CATEGORIES).map(c =>
    '<button type="button" onclick="achFilter=\'' + c.key + '\'; renderAchievementsModal()" class="' +
    (achFilter === c.key ? 'bg-terracotta-600 text-white border-terracotta-400' : 'bg-warm-950 text-warm-300 border-warm-700') +
    ' shrink-0 px-2 py-1 rounded-lg border text-[10px] font-bold">' + c.icon + ' ' + c.label + '</button>').join('');
  const list = ACHIEVEMENTS.filter(a => achFilter === 'all' || a.cat === achFilter)
    .sort((x, y) => (achState.unlocked[y.id] ? 1 : 0) - (achState.unlocked[x.id] ? 1 : 0));
  const cards = list.map(a => {
    const got = !!achState.unlocked[a.id];
    const p = Math.min(a.goal, achProgress(a)), pct = Math.round(p / a.goal * 100);
    return '<div class="rounded-xl border p-2 flex items-center gap-2 ' + (got ? 'border-yellow-500/60 bg-yellow-500/10' : 'border-warm-800 bg-warm-950/70') + '">' +
      '<div class="w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0 ' + (got ? 'bg-yellow-500/20' : 'bg-warm-900 grayscale opacity-60') + '">' + a.icon + '</div>' +
      '<div class="min-w-0 flex-1">' +
        '<div class="flex items-center justify-between gap-1"><span class="text-xs font-extrabold truncate ' + (got ? 'text-yellow-200' : 'text-warm-200') + '">' + a.name + '</span>' +
        '<span class="text-[9px] font-bold shrink-0 ' + (got ? 'text-sage-300' : 'text-yellow-300/80') + '">' + (got ? '✓ Açıldı' : '+' + a.reward + ' 🪙') + '</span></div>' +
        '<div class="text-[10px] text-warm-400 truncate">' + a.desc + '</div>' +
        (got ? '' : '<div class="mt-1 h-1.5 rounded-full bg-warm-800 overflow-hidden"><div class="h-full bg-terracotta-500" style="width:' + pct + '%"></div></div><div class="text-[9px] text-warm-500 mt-0.5">' + p + ' / ' + a.goal + '</div>') +
      '</div></div>';
  }).join('');
  body.innerHTML = '<div class="flex gap-1 overflow-x-auto pb-1 shrink-0">' + chips + '</div>' +
    '<div class="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 content-start">' + cards + '</div>';
}

// Mini-game events from js/break_games.js
window.onBreakGameEvent = function (type, gameId, extra) {
  if (type === 'open') achTrack('gamesOpened');
  else if (type === 'win') achTrack('gamesWon');
  else if (type === 'daily_word_win') {
    achState.stats.wordWins++;
    if (extra && extra.tries <= 2) achState.stats.wordFast++;
    saveAchievements();
    achCheckAll();
  }
};

loadAchievements();
