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
    gamesOpened: 0, gamesWon: 0, wordWins: 0, wordFast: 0, goalsDone: 0,
    g: null   // oyun kupaları: { win, best, low, flag, played, day }
  }
};

const ACH_CATEGORIES = [
  { key: 'study', label: 'Çalışma', icon: '📚' },
  { key: 'streak', label: 'Seri', icon: '🔥' },
  { key: 'room', label: 'Oda & Avatar', icon: '🛋️' },
  { key: 'pet', label: 'Evcil Hayvan', icon: '🐾' },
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


  { id: 'goal_done', cat: 'goals', icon: '✅', name: 'Hedef Avcısı', desc: 'Bir çalışma hedefini tamamla.', stat: 'goalsDone', goal: 1, reward: 50 },
  { id: 'goals_10', cat: 'goals', icon: '📋', name: 'Liste Canavarı', desc: '10 çalışma hedefi tamamla.', stat: 'goalsDone', goal: 10, reward: 300 }
];

// ---------------------------------------------------------------- OYUN KUPALARI
// Oyun Salonu > Kupa Odası. tier: 1 bronz, 2 gümüş, 3 altın.
const G = () => achState.stats.g || (achState.stats.g = { win: {}, best: {}, low: {}, flag: {}, played: {}, maps: {}, day: null, dayDone: [], trio: 0 });
const win = id => G().win[id] || 0, best = id => G().best[id] || 0, flag = id => G().flag[id] || 0;
const low = (id, max) => G().low[id] != null && G().low[id] <= max ? 1 : 0;
const TROPHIES = [
  { id: 'game_first', icon: '🕹️', tier: 1, name: 'Mola Keyfi', desc: 'Bir mola oyunu aç.', progress: () => achState.stats.gamesOpened, goal: 1, reward: 100 },
  { id: 'game_explore', icon: '🧭', tier: 2, name: 'Meraklı Oyuncu', desc: '8 farklı oyun dene.', progress: () => Object.keys(G().played).length, goal: 8, reward: 250 },
  { id: 'game_wins_10', icon: '🥇', tier: 2, name: 'Oyun Canavarı', desc: 'Mola oyunlarında 10 kez kazan.', progress: () => achState.stats.gamesWon, goal: 10, reward: 250 },
  { id: 'game_wins_100', icon: '👑', tier: 3, name: 'Salonun Efsanesi', desc: 'Mola oyunlarında 100 kez kazan.', progress: () => achState.stats.gamesWon, goal: 100, reward: 600 },
  { id: 'word_first', icon: '🔤', tier: 1, name: 'Kelime Avcısı', desc: 'Günün kelimesini bul.', progress: () => achState.stats.wordWins, goal: 1, reward: 100 },
  { id: 'word_5', icon: '📖', tier: 2, name: 'Sözlük Kurdu', desc: 'Günün kelimesini 5 kez bul.', progress: () => achState.stats.wordWins, goal: 5, reward: 250 },
  { id: 'word_fast', icon: '⚡', tier: 3, name: 'Keskin Zeka', desc: 'Günün kelimesini en fazla 2 denemede bul.', progress: () => achState.stats.wordFast, goal: 1, reward: 600 },
  { id: 'daily_trio', icon: '📅', tier: 3, name: 'Günün Üçlüsü', desc: 'Üç günlük oyunu aynı gün bitir.', progress: () => G().trio, goal: 3, reward: 600 },
  { id: 'snake_10', icon: '🐍', tier: 1, name: 'Acemi Yılancı', desc: 'Piksel Yılan\'da 10 puan yap.', progress: () => best('snake'), goal: 10, reward: 100 },
  { id: 'snake_30', icon: '🐉', tier: 3, name: 'Dev Yılan', desc: 'Piksel Yılan\'da 30 puan yap.', progress: () => best('snake'), goal: 30, reward: 600 },
  { id: 'snake_maps', icon: '🗺️', tier: 2, name: 'Harita Gezgini', desc: 'Piksel Yılan\'da 4 farklı harita oyna.', progress: () => Object.keys(G().maps).length, goal: 4, reward: 250 },
  { id: 'mines_win', icon: '💣', tier: 1, name: 'Mayın Uzmanı', desc: 'Mayın Tarlası\'nı temizle.', progress: () => win('mines'), goal: 1, reward: 100 },
  { id: 'mines_fast', icon: '⏱️', tier: 3, name: 'Soğukkanlı', desc: 'Mayın Tarlası\'nı 90 saniyede bitir.', progress: () => low('mines', 90), goal: 1, reward: 600 },
  { id: 'memory_sharp', icon: '🐾', tier: 2, name: 'Fil Hafızası', desc: 'Pati Hafıza\'yı en fazla 16 hamlede bitir.', progress: () => low('memory', 16), goal: 1, reward: 250 },
  { id: 'xox_win', icon: '❌', tier: 1, name: 'Üçü Bir Arada', desc: 'XOX maçı kazan.', progress: () => win('xox'), goal: 1, reward: 100 },
  { id: 'xox_master', icon: '🧠', tier: 3, name: 'Ustayı Yenen', desc: 'XOX\'te Usta\'ya karşı 3 maç kazan.', progress: () => flag('xox_hard'), goal: 3, reward: 600 },
  { id: 'four_win', icon: '🟠', tier: 2, name: 'Dörtte Dört', desc: 'Dört Taş\'ta 3 kez kazan.', progress: () => win('four'), goal: 3, reward: 250 },
  { id: 'slide_win', icon: '🔢', tier: 2, name: 'Sıraya Dizen', desc: 'Kayan Sayılar\'ı çöz.', progress: () => win('slide'), goal: 1, reward: 250 },
  { id: 'simon_8', icon: '🎨', tier: 1, name: 'Renk Avcısı', desc: 'Renk Sırası\'nda 8. seviyeye ulaş.', progress: () => best('simon'), goal: 8, reward: 100 },
  { id: 'simon_15', icon: '🌈', tier: 3, name: 'Gökkuşağı Hafızası', desc: 'Renk Sırası\'nda 15. seviyeye ulaş.', progress: () => best('simon'), goal: 15, reward: 600 },
  { id: 'sudoku_first', icon: '🧩', tier: 1, name: 'İlk Sudoku', desc: 'Bir sudoku çöz.', progress: () => win('sudoku'), goal: 1, reward: 100 },
  { id: 'sudoku_clean', icon: '✨', tier: 2, name: 'Hatasız Sudoku', desc: 'Bir sudokuyu hiç hata yapmadan çöz.', progress: () => flag('sudoku_clean'), goal: 1, reward: 250 },
  { id: 'sudoku_10', icon: '🏯', tier: 3, name: 'Sudoku Ustası', desc: 'Orta zorlukta 10 sudoku çöz.', progress: () => flag('sudoku_medium'), goal: 10, reward: 600 },
  { id: 'hangman_clean', icon: '🪢', tier: 2, name: 'İpten Dönen', desc: 'Adam Asmaca\'yı hiç yanlış yapmadan bil.', progress: () => flag('hangman_clean'), goal: 1, reward: 250 },
  { id: 'search_5', icon: '🔍', tier: 1, name: 'Harf Dedektifi', desc: 'Kelime Avı\'nda 5 tablo bitir.', progress: () => win('wordsearch'), goal: 5, reward: 100 },
  { id: 'wheel_1', icon: '🎡', tier: 1, name: 'Çark Döndü', desc: 'Harf Çarkı\'nı bitir.', progress: () => win('wheel'), goal: 1, reward: 100 },
  { id: 'wheel_7', icon: '🎠', tier: 3, name: 'Çark Ustası', desc: '7 Harf Çarkı bulmacası bitir.', progress: () => win('wheel'), goal: 7, reward: 600 },
  { id: 'anagram_3', icon: '🔀', tier: 1, name: 'Harf Cambazı', desc: 'Kelime Karıştırma\'yı 3 kez bitir.', progress: () => win('anagram'), goal: 3, reward: 100 },
  { id: 'bricks_1000', icon: '🧱', tier: 2, name: 'Yıkım Ekibi', desc: 'Tuğla Kırıcı\'da 1000 puan yap.', progress: () => best('bricks'), goal: 1000, reward: 250 },
  { id: 'lights_10', icon: '💡', tier: 2, name: 'Elektrikçi', desc: 'Işıkları Söndür\'de 10. bölümü geç.', progress: () => best('lights'), goal: 10, reward: 250 },
  { id: 'reaction_300', icon: '🚦', tier: 1, name: 'Hızlı Parmak', desc: 'Refleks ortalaman 350 ms altına insin.', progress: () => low('reaction', 350), goal: 1, reward: 100 },
  { id: 'reaction_230', icon: '🚀', tier: 3, name: 'Işık Hızı', desc: 'Refleks ortalaman 260 ms altına insin.', progress: () => low('reaction', 260), goal: 1, reward: 600 },
  { id: 'chess_win', icon: '♟️', tier: 2, name: 'Şah Mat', desc: 'Satrançta yapay zekayı yen.', progress: () => flag('chess_game'), goal: 1, reward: 250 },
  { id: 'chess_hard', icon: '♛', tier: 3, name: 'Büyük Usta', desc: 'Satrançta Zor seviyeyi yen.', progress: () => flag('chess_hard'), goal: 1, reward: 600 },
  { id: 'chess_puzzles', icon: '🔎', tier: 2, name: 'Taktik Avcısı', desc: '20 satranç bulmacası çöz.', progress: () => flag('chess_puzzle'), goal: 20, reward: 250 },
  { id: 'checkers_win', icon: '⛀', tier: 1, name: 'Dama Demek', desc: 'Damada yapay zekayı yen.', progress: () => win('checkers'), goal: 1, reward: 100 },
];
TROPHIES.forEach(t => { t.trophy = true; ACHIEVEMENTS.push(t); });

function trophyEvent(type, id, extra) {
  const g = G(), x = extra || {};
  const bump = k => { g.flag[k] = (g.flag[k] || 0) + 1; };
  const lower = v => { if (v != null && (g.low[id] == null || v < g.low[id])) g.low[id] = v; };
  if (type === 'open') g.played[id] = 1;
  if (type === 'score') {
    if (x.unit === 'ms') lower(x.score); else g.best[id] = Math.max(g.best[id] || 0, x.score || 0);
    if (id === 'snake' && x.map) g.maps[x.map] = 1;
  }
  if (type === 'win') {
    if (!x.puzzle) g.win[id] = (g.win[id] || 0) + 1;
    if (id === 'mines') lower(x.seconds);
    if (id === 'memory') lower(x.moves);
    if (id === 'bricks') g.best.bricks = Math.max(g.best.bricks || 0, x.score || 0);
    if (id === 'lights') g.best.lights = Math.max(g.best.lights || 0, x.level || 0);
    if (id === 'xox' && x.diff === 'hard') bump('xox_hard');
    if (id === 'sudoku') { if (!x.mistakes) bump('sudoku_clean'); if (x.diff === 'medium') bump('sudoku_medium'); }
    if (id === 'hangman' && !x.wrong) bump('hangman_clean');
    if (id === 'chess') { if (x.puzzle) bump('chess_puzzle'); else { bump('chess_game'); if (x.diff === 'hard') bump('chess_hard'); } }
  }
  if ((type === 'win' || (type === 'lose' && id === 'daily_puzzle')) && ['wordle', 'wheel', 'daily_puzzle'].includes(id)) {
    const today = achTodayISO();
    if (g.day !== today) { g.day = today; g.dayDone = []; }
    if (!g.dayDone.includes(id)) g.dayDone.push(id);
    g.trio = Math.max(g.trio, g.dayDone.length);
  }
}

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
    if (typeof ecoAddGold === 'function') ecoAddGold(ecoAchievementGold(reward));
  }
  if (document.hidden && typeof nativeNotifyAchievement === 'function') nativeNotifyAchievement(fresh[0].name);
  const cup = fresh.filter(a => a.trophy).pop();
  if (cup && typeof appToast === 'function') appToast('🏆 <span>Yeni kupa:</span> <b>' + cup.name + '</b>', 3200);
  const room = document.getElementById('trophyRoomView');
  if (room && room.offsetParent) renderTrophyRoom();
}

const TROPHY_COLORS = { 0: ['#3a322b', '#463c33', '#2e2721'], 1: ['#b9703f', '#dd9a66', '#87492a'], 2: ['#aeb6c2', '#e3e8ee', '#7b8492'], 3: ['#e3ab2e', '#ffdf7e', '#a8741a'] };
const trophyCache = {};
function trophyImg(tier) {
  if (trophyCache[tier]) return trophyCache[tier];
  const [c, lt, dk] = TROPHY_COLORS[tier];
  const sp = pxSprite('trophy|' + tier, 18, 19, g => {
    g.rect(1, 3, 16, 1, c); g.rect(1, 3, 1, 5, c); g.rect(16, 3, 1, 5, c); g.rect(2, 8, 2, 1, c); g.rect(14, 8, 2, 1, c);
    g.rect(4, 1, 10, 9, c); g.rect(5, 10, 8, 1, c); g.rect(6, 11, 6, 1, dk); g.rect(3, 1, 12, 1, lt);
    g.rect(5, 3, 1, 5, lt); g.rect(13, 2, 1, 8, dk); g.rect(8, 12, 2, 2, dk);
    g.rect(6, 14, 6, 1, c); g.rect(4, 15, 10, 3, tier ? '#5a3a24' : dk); g.rect(4, 15, 10, 1, tier ? '#7a5236' : c); g.rect(7, 16, 4, 1, tier ? lt : c);
  }, []);
  return (trophyCache[tier] = pxCanvasToDataUrl(sp, 4));
}

function trophyTap(id) {
  const a = TROPHIES.find(t => t.id === id), got = achState.unlocked[id];
  appToast('<b>' + a.icon + ' ' + a.name + '</b><br><span>' + a.desc + '</span><br><span>' + (got ? '✓ Kazanıldı' : Math.min(a.goal, achProgress(a)) + ' / ' + a.goal) + '</span>', 3200);
}

function achCardHtml(a) {
  const got = !!achState.unlocked[a.id];
  const p = Math.min(a.goal, achProgress(a));
  return '<div class="set-row" style="cursor:default"><span class="set-ico"' + (got ? '' : ' style="filter:grayscale(1);opacity:.5"') + '>' + a.icon + '</span>' +
    '<span class="flex-1 min-w-0"><span class="set-lbl block">' + a.name + '</span><span class="set-sub block">' + a.desc + '</span></span>' +
    '<span class="set-val">' + (got ? '✓' : p + ' / ' + a.goal) + '</span></div>';
}

function renderTrophyRoom() {
  const box = document.getElementById('trophyRoomView');
  if (!box) return;
  const done = TROPHIES.filter(a => achState.unlocked[a.id]).length;
  const per = window.innerWidth >= 640 ? 6 : 4;
  let shelves = '';
  for (let i = 0; i < TROPHIES.length; i += per) {
    shelves += '<div class="shelf">' + TROPHIES.slice(i, i + per).map(a => {
      const got = !!achState.unlocked[a.id];
      return '<button type="button" class="trophy ' + (got ? 'is-won' : '') + '" onclick="trophyTap(\'' + a.id + '\')"><span>' + a.name + '</span><img src="' + trophyImg(got ? a.tier : 0) + '" alt="" class="pixelated" /></button>';
    }).join('') + '</div>';
  }
  const open = box.querySelector('details') && box.querySelector('details').open;
  const rest = ACHIEVEMENTS.filter(a => !a.trophy), restDone = rest.filter(a => achState.unlocked[a.id]).length;
  box.innerHTML =
    '<div class="flex items-center gap-3 mb-4"><span class="text-xs font-extrabold text-amber-300 whitespace-nowrap">🏆 ' + done + ' / ' + TROPHIES.length + '</span>' +
      '<div class="flex-1 h-2 rounded-full bg-warm-800 overflow-hidden"><div class="h-full bg-amber-500" style="width:' + Math.round(done / TROPHIES.length * 100) + '%"></div></div></div>' +
    shelves +
    '<div class="set-group"><details class="set-details"' + (open ? ' open' : '') + '><summary class="set-row"><span class="set-ico">📚</span><span class="set-lbl flex-1">Çalışma başarımları</span><span class="set-val">' + restDone + ' / ' + rest.length + '</span><span class="set-chev">›</span></summary>' +
      rest.map(achCardHtml).join('') + '</details></div>';
}

// Mini-game events from js/break_games.js
window.onBreakGameEvent = function (type, gameId, extra) {
  trophyEvent(type, gameId, extra);
  if (type === 'score' || type === 'lose') { saveAchievements(); achCheckAll(); return; }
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
