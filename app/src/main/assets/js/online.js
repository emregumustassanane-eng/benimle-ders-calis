// =========================================================================
// ÇEVRİMİÇİ (ÖNİZLEME) + AÇILIŞ MENÜSÜ
// There is no server yet: every online screen runs on deterministic sample
// data (ONLINE_USERS) and on the user's own local numbers, so the whole flow
// can be designed and tested now. Places that need the server are marked
// with "sunucu" in the comments; ONLINE_API below is the single seam where
// real calls will go.
//
//  - Açılış menüsü: Çevrimdışı / Çevrimiçi + "son tekniğinle hemen başla".
//  - Ana: profil, şu an çalışanlar, arkadaşların canlı durumu, düello kutusu.
//  - Odalar: oda kodu / davet linki, herkese açık kütüphaneler, ortak sayaç,
//    birlikte bitirince +1 bilet.
//  - Arkadaşlar & Gruplar: arkadaş kodu, istekler, dürtme, haftalık grup hedefi.
//  - Sıralama: günlük / haftalık / aylık, arkadaşlar / genel / sınav grubu.
//  - Arena: 17 oyunun hepsi için düello ve oyun sıralaması (gerçek oyun açılır,
//    bilet harcanır, skor rakiple karşılaştırılır).
//  - Profil: avatar seçme menüsü (odadaki avatar, hazır avatarlar, rastgele),
//    çerçeve, kullanıcı adı, durum, gizlilik.
// =========================================================================
const ONLINE_KEY = 'studyWithMe_online_v1';
const SITE_URL = 'https://benimle-ders-calis.vercel.app/';

const onlineState = {
  mode: null,            // 'offline' | 'online' | null (ask)
  remember: false,
  bannerHidden: false,
  profile: null,
  friends: ['u1', 'u2', 'u3', 'u5', 'u8', 'u11'],
  incoming: ['u14', 'u17'],
  sent: [],
  groups: [{ id: 'g1', name: 'Sayısalcılar 🔢', code: 'GRP7K2', goalHours: 20, members: ['u1', 'u3', 'u8'] }],
  myRooms: [],
  activeRoom: null,      // room code while studying "together"
  duels: [],             // { id, game, opp, mine, theirs, result, at }
  incomingDuels: [{ id: 'd_in1', game: 'snake', opp: 'u2', theirs: 18 }, { id: 'd_in2', game: 'bricks', opp: 'u5', theirs: 1400 }],
  frame: 'none'
};
try { Object.assign(onlineState, JSON.parse(localStorage.getItem(ONLINE_KEY) || '{}')); } catch (e) {}
// Kaldırılan oyunların eski düelloları listede kalmasın.
['duels', 'incomingDuels'].forEach(k => { onlineState[k] = (onlineState[k] || []).filter(d => d.game !== 'math' && d.game !== 'bubbles'); });

function saveOnline() {
  try { localStorage.setItem(ONLINE_KEY, JSON.stringify(onlineState)); } catch (e) {}
}

// ---------------------------------------------------------------- SAMPLE DATA
const ONLINE_NAMES = ['Ayşe', 'Mert', 'Zeynep', 'Emre', 'Elif', 'Can', 'Defne', 'Burak', 'Ece', 'Kerem', 'Selin', 'Arda', 'Nehir', 'Yusuf', 'İrem', 'Kaan', 'Melis', 'Barış', 'Duru', 'Ozan', 'Ada', 'Efe', 'Lara', 'Deniz'];
const ONLINE_STATUSES = ['YKS 2027 🎯', 'Sayısal 400+ hedefim', 'KPSS lisans', 'Final haftası 😵', 'LGS yolunda', 'Tıp hayali 🩺', 'Bugün 6 saat!', 'Kahve + Pomodoro ☕', 'Sessiz kütüphane modu', 'Vize bitti, final kaldı'];
const ONLINE_EXAMS = ['yks', 'yks', 'yks', 'kpss', 'lgs', 'final', 'yks', 'ales'];
const SUBJECT_IDS = ['mat', 'fiz', 'kim', 'bio', 'tr', 'tar', 'cog', 'edb', 'ing'];

const ONLINE_USERS = ONLINE_NAMES.map((name, i) => {
  const r = seededRand('user' + i);
  const online = r() < 0.6;
  const studying = online && r() < 0.75;
  return {
    id: 'u' + (i + 1),
    name,
    handle: name.toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü]/g, '') + (10 + Math.floor(r() * 89)),
    code: '#' + Math.floor(r() * 0xffffff).toString(36).toUpperCase().padStart(5, 'X'),
    seed: 'avatar' + i,
    status: ONLINE_STATUSES[Math.floor(r() * ONLINE_STATUSES.length)],
    exam: ONLINE_EXAMS[Math.floor(r() * ONLINE_EXAMS.length)],
    online, studying,
    subject: SUBJECT_IDS[Math.floor(r() * SUBJECT_IDS.length)],
    phaseEnd: Date.now() + Math.floor(r() * 25 * 60000) + 60000,
    onBreak: studying && r() < 0.2,
    todayMin: Math.floor(r() * 380),
    weekMin: Math.floor(600 + r() * 2400),
    monthMin: Math.floor(3000 + r() * 9000),
    streak: Math.floor(r() * 60),
    best: {}
  };
});
ONLINE_USERS.forEach(u => {
  const r = seededRand('best' + u.id);
  (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).forEach(g => { u.best[g.id] = gameSampleScore(g.id, r); });
});

function gameSampleScore(id, r) {
  const ranges = { snake: [6, 60], bricks: [200, 3200], simon: [4, 22], reaction: [190, 420], anagram: [2, 14], mines: [30, 240], sudoku: [180, 1400], slide: [40, 300], memory: [12, 40] };
  const [a, b] = ranges[id] || [1, 20];
  return Math.round(a + r() * (b - a));
}

function userById(id) { return ONLINE_USERS.find(u => u.id === id); }

function userAvatarCfg(u) { return randomAvatarCfg(u.seed); }

// ---------------------------------------------------------------- PROFILE
function myProfile() {
  if (!onlineState.profile) {
    const r = seededRand(String(Date.now()));
    onlineState.profile = {
      name: (typeof tr === 'function' ? tr('Çalışkan') : 'Çalışkan') + (100 + Math.floor(r() * 899)),
      status: 'Benimle ders çalış! 📚',
      code: '#' + Math.floor(r() * 0xffffff).toString(36).toUpperCase().padStart(5, 'K'),
      avatar: null,        // null = use the room avatar
      privacy: 'friends'
    };
    saveOnline();
  }
  return onlineState.profile;
}

function myAvatarCfg() {
  const p = myProfile();
  return p.avatar || (typeof avatarConfig !== 'undefined' ? avatarConfig : randomAvatarCfg('me'));
}

function myStats() {
  return {
    todayMin: typeof logMinutesToday === 'function' ? logMinutesToday() : 0,
    weekMin: typeof logMinutesSince === 'function' ? logMinutesSince(7) : 0,
    monthMin: typeof logMinutesSince === 'function' ? logMinutesSince(30) : 0,
    streak: typeof streakState !== 'undefined' ? streakState.days : 0
  };
}

// Çerçeveler index.html'deki .af-* sınıflarıyla çizilir (gradyan kenar + parıltı).
// need = günlük seri, month = son 30 günde çalışılan dakika.
const AVATAR_FRAMES = [
  { id: 'none', name: 'Sade', cls: 'ring-0', need: 0 },
  { id: 'sage', name: 'Adaçayı', cls: 'af af-sage', need: 0 },
  { id: 'wood', name: 'Ahşap', cls: 'af af-wood', need: 0 },
  { id: 'pixel', name: 'Piksel', cls: 'af af-pixel', need: 0 },
  { id: 'amber', name: 'Alev', cls: 'af af-flame', need: 3, label: '3 günlük seri' },
  { id: 'candy', name: 'Şeker', cls: 'af af-candy', need: 5, label: '5 günlük seri' },
  { id: 'sky', name: 'Gökyüzü', cls: 'af af-sky', need: 7, label: '7 günlük seri' },
  { id: 'leaf', name: 'Bahar', cls: 'af af-leaf', need: 10, label: '10 günlük seri' },
  { id: 'rose', name: 'Gül', cls: 'af af-rose', need: 14, label: '14 günlük seri' },
  { id: 'ocean', name: 'Okyanus', cls: 'af af-ocean', need: 21, label: '21 günlük seri' },
  { id: 'gold', name: 'Altın Taç', cls: 'af af-gold', need: 30, label: '30 günlük seri' },
  { id: 'galaxy', name: 'Galaksi', cls: 'af af-galaxy', need: 45, label: '45 günlük seri' },
  { id: 'rainbow', name: 'Gökkuşağı', cls: 'af af-rainbow', need: 60, label: '60 günlük seri' },
  { id: 'neon', name: 'Neon', cls: 'af af-neon', month: 600, label: 'Ayda 10 saat' },
  { id: 'ice', name: 'Buz', cls: 'af af-ice', month: 1500, label: 'Ayda 25 saat' },
  { id: 'lava', name: 'Lav', cls: 'af af-lava', month: 3000, label: 'Ayda 50 saat' },
  { id: 'diamond', name: 'Elmas', cls: 'af af-diamond', month: 6000, label: 'Ayda 100 saat' }
];

function frameUnlocked(f, st) {
  st = st || myStats();
  if (f.month) return st.monthMin >= f.month;
  return st.streak >= (f.need || 0);
}

function frameCls(id) { return (AVATAR_FRAMES.find(f => f.id === id) || AVATAR_FRAMES[0]).cls; }

// ---------------------------------------------------------------- SERVER SEAM
// sunucu: replace these with real requests (and websocket events for rooms).
const ONLINE_API = {
  // sunucu: gerçek çevrimiçi sayısı buradan gelecek; o zamana kadar gösterilmez.
  liveCount() { return null; },
  joinRoom(code) { return publicRoomByCode(code) || sampleRoom(code); },
  sendFriendRequest(codeOrName) { return { ok: true, pending: true }; }
};

// ---------------------------------------------------------------- ROOMS
const PUBLIC_ROOMS = [
  { code: 'YKS400', name: 'YKS Sayısal Kütüphanesi', tags: ['YKS', 'Sayısal'], tech: 'deep_50_10', emoji: '📐', base: 52 },
  { code: 'SESSIZ', name: 'Sessiz Kütüphane', tags: ['Herkes'], tech: 'pomodoro_25_5', emoji: '🤫', base: 118 },
  { code: 'KPSS26', name: 'KPSS Çalışma Salonu', tags: ['KPSS'], tech: 'deep_50_10', emoji: '🏛️', base: 37 },
  { code: 'GECEKU', name: 'Gece Kuşları 🦉', tags: ['Gece', 'Herkes'], tech: 'pomodoro_25_5', emoji: '🌙', base: 64 },
  { code: 'LGS8SN', name: 'LGS 8. Sınıflar', tags: ['LGS'], tech: 'pomodoro_25_5', emoji: '🏫', base: 29 },
  { code: 'FINALW', name: 'Final Haftası Kampı', tags: ['Üniversite'], tech: 'desktime_52_17', emoji: '🔥', base: 81 }
];

function publicRoomByCode(code) { return PUBLIC_ROOMS.find(r => r.code === String(code).toUpperCase()); }

function sampleRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || randomCode();
  const mine = onlineState.myRooms.find(r => r.code === code);
  if (mine) return mine;
  return { code, name: 'Çalışma Odası ' + code, tags: ['Özel'], tech: 'pomodoro_25_5', emoji: '🔑', base: 3 + (code.charCodeAt(0) % 5), private: true };
}

function randomCode() {
  const abc = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

function roomMembers(room) {
  const r = seededRand('room' + room.code);
  const count = Math.min(12, Math.max(2, room.private ? room.base : 9));
  const pool = ONLINE_USERS.slice().sort(() => r() - 0.5);
  if (room.private) {
    const fr = onlineState.friends.map(userById).filter(Boolean);
    return fr.slice(0, count);
  }
  return pool.slice(0, count);
}

function roomPeopleCount(room) {
  return room.private ? roomMembers(room).length + 1 : room.base + Math.floor((Date.now() / 60000) % 7);
}

function roomTech(room) {
  return (typeof STUDY_TECHNIQUES !== 'undefined' && STUDY_TECHNIQUES.find(t => t.id === room.tech)) || (typeof STUDY_TECHNIQUES !== 'undefined' ? STUDY_TECHNIQUES[0] : { name: 'Pomodoro', shortName: 'Pomodoro', workMin: 25, breakMin: 5, icon: '🍅' });
}

// Shared timer: everyone in the room follows the same cycle, anchored at the
// top of the hour (sunucu: the server sends the room's anchor instead).
function roomTimer(room) {
  const t = roomTech(room);
  const cycle = (t.workMin + t.breakMin) * 60;
  const anchor = new Date(); anchor.setMinutes(0, 0, 0);
  const pos = Math.floor((Date.now() - anchor.getTime()) / 1000) % cycle;
  const work = pos < t.workMin * 60;
  return { work, left: work ? t.workMin * 60 - pos : cycle - pos, tech: t };
}

function inviteLink(kind, code) {
  const base = /^https?:/.test(location.protocol) ? location.origin + location.pathname : SITE_URL;
  return base + '?' + kind + '=' + encodeURIComponent(code.replace('#', ''));
}

function shareLink(url, text) {
  text = tr(text);
  try {
    if (navigator.share) { navigator.share({ title: 'Benimle Çalış', text, url }).catch(() => {}); return; }
  } catch (e) {}
  copyText(text + ' ' + url, '🔗 Davet linki kopyalandı');
}

// ---------------------------------------------------------------- LAUNCH MENU
function maybeShowLaunchMenu() {
  const params = new URLSearchParams(location.search);
  if (params.get('oda')) { openOnlineHub('rooms'); onlineOpenRoom(params.get('oda')); return; }
  if (params.get('arkadas')) { openOnlineHub('friends'); onlineFriendPrefill = '#' + params.get('arkadas').toUpperCase(); renderOnlineHub(); return; }
  if (onlineState.remember && onlineState.mode) {
    if (onlineState.mode === 'online') openOnlineHub('home');
    return;
  }
  showLaunchMenu();
}

function showLaunchMenu() {
  let el = document.getElementById('launchMenu');
  if (!el) {
    el = document.createElement('div');
    el.id = 'launchMenu';
    el.className = 'launch-menu fixed inset-0 z-[96] overflow-y-auto';
    document.body.appendChild(el);
  }
  const tech = typeof STUDY_TECHNIQUES !== 'undefined' ? (STUDY_TECHNIQUES.find(t => t.id === quickStartTechId()) || STUDY_TECHNIQUES[0]) : null;
  const p = myProfile();
  const st = myStats();
  const exam = typeof examPrimary === 'function' ? examPrimary() : null;
  el.classList.remove('hidden');
  el.innerHTML =
    '<div class="min-h-full w-full flex items-center justify-center p-4" style="padding-top:max(16px,env(safe-area-inset-top));padding-bottom:max(16px,env(safe-area-inset-bottom))">' +
    '<div class="w-full max-w-3xl flex flex-col gap-3 launch-in">' +
      '<div class="flex items-center gap-3">' +
        avatarImgHtml(myAvatarCfg(), 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-terracotta-400/60 ' + frameCls(onlineState.frame)) +
        '<div class="min-w-0"><div class="font-pixel text-[10px] sm:text-xs text-terracotta-300 tracking-wider">BENİMLE ÇALIŞ</div>' +
        '<div class="text-lg sm:text-2xl font-extrabold text-white leading-tight">Bugün nasıl çalışalım?</div>' +
        '<div class="text-[11px] text-warm-400 truncate">🔥 ' + st.streak + ' gün seri • Bugün ' + fmtMinutes(st.todayMin) + (exam ? ' • 🎯 ' + escapeHtml(exam.name) + ': ' + examDaysLabel(exam) : '') + '</div></div>' +
      '</div>' +
      (tech ? '<button type="button" onclick="launchChoose(\'offline\', true)" class="quick-start-btn w-full rounded-2xl bg-sage-600 hover:bg-sage-500 active:scale-[0.99] transition text-white p-3 flex items-center gap-3 shadow-xl border border-sage-400/50 text-left">' +
        '<span class="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center text-2xl shrink-0">⚡</span>' +
        '<span class="min-w-0 flex-1"><span class="block text-base font-extrabold">Hemen Çalışmaya Başla</span>' +
        '<span class="block text-[11px] text-sage-100 truncate">' + tech.icon + ' ' + escapeHtml(tech.shortName) + ' • ' + tech.workMin + ' dk odak • 3 saniyede başlar</span></span>' +
        '<span class="text-xl shrink-0">▶</span></button>' : '') +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        launchCard('offline', '🏠', 'Çevrimdışı', 'Kendi pixel odanda, sanal çalışma arkadaşınla sessizce çalış. İnternet gerekmez.',
          ['10 odak tekniği', 'Kayıtlar ve istatistik', 'Mola oyunları ve sandıklar'], 'bg-warm-900 border-warm-700 hover:border-terracotta-400') +
        launchCard('online', '🌐', 'Çevrimiçi', 'Arkadaşlarınla aynı odada çalış, sıralamada yarış, oyunlarda düello yap.',
          ['Oda kodu ve davet linki', 'Haftalık liderlik tablosu', 'Oyunlarda düello'], 'bg-gradient-to-br from-sky-950/60 via-warm-900 to-warm-900 border-sky-500/40 hover:border-sky-300') +
      '</div>' +
    '</div></div>';
}

function launchCard(mode, icon, title, desc, bullets, cls, extra) {
  return '<button type="button" onclick="launchChoose(\'' + mode + '\')" class="launch-card text-left rounded-2xl border p-4 flex flex-col gap-2 transition active:scale-[0.99] ' + cls + '">' +
    '<div class="flex items-center gap-2"><span class="w-12 h-12 rounded-xl bg-warm-950/70 border border-warm-700 flex items-center justify-center text-2xl">' + icon + '</span>' +
    '<span class="min-w-0"><span class="block text-base font-extrabold text-white">' + title + '</span>' + (mode === 'online' ? '<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 text-[9px] font-extrabold">ÖNİZLEME</span>' : '<span class="text-[10px] text-sage-300 font-bold">Hazır</span>') + '</span></div>' +
    '<p class="text-[11px] text-warm-300 leading-snug">' + desc + '</p>' +
    '<ul class="text-[11px] text-warm-200 flex flex-col gap-0.5">' + bullets.map(b => '<li>✓ ' + b + '</li>').join('') + '</ul>' +
    (extra || '') +
  '</button>';
}

function launchChoose(mode, quick) {
  onlineState.mode = mode;
  saveOnline();
  const el = document.getElementById('launchMenu');
  if (el) el.classList.add('hidden');
  if (mode === 'online') openOnlineHub('home');
  else closeOnlineHub();
  if (quick && typeof quickStartNow === 'function') quickStartNow();
  else askRememberLaunch(mode);
}

// Her mod ilk kez seçildiğinde bir kez sorulur; sonra Ayarlar'dan değiştirilir.
function askRememberLaunch(mode) {
  const asked = onlineState.rememberAsked || (onlineState.rememberAsked = {});
  if (onlineState.remember || asked[mode]) return;
  asked[mode] = 1;
  saveOnline();
  const el = document.createElement('div');
  el.id = 'rememberAsk';
  el.className = 'app-sheet fixed inset-0 z-[96] bg-warm-950/80 flex items-center justify-center p-4';
  el.innerHTML = '<div class="ask-card" role="dialog" aria-modal="true">' +
    '<div class="text-base font-extrabold text-white mb-3">' + (mode === 'online' ? 'Hep çevrimiçi mi başlayalım?' : 'Hep çevrimdışı mı başlayalım?') + '</div>' +
    '<div class="set-group"><label class="set-row"><span class="set-lbl flex-1">Seçimimi hatırla, açılış menüsünü gösterme</span><input type="checkbox" id="rememberAskChk" class="sw" /></label></div>' +
    '<div id="rememberAskNote" class="hidden text-xs text-sage-300 leading-relaxed mt-2">Bu seçeneği Ayarlar kısmından dilediğin zaman değiştirebilirsin.</div>' +
    '<button type="button" class="w-full mt-4 py-3 rounded-xl bg-terracotta-600 text-white text-sm font-extrabold">Tamam</button></div>';
  document.body.appendChild(el);
  const chk = el.querySelector('#rememberAskChk');
  chk.onchange = () => { onlineState.remember = chk.checked; saveOnline(); el.querySelector('#rememberAskNote').classList.toggle('hidden', !chk.checked); };
  el.querySelector('button').onclick = () => el.remove();
}

function setLaunchMenuShown(show) {
  onlineState.remember = !show;
  if (!onlineState.mode) onlineState.mode = 'offline';
  saveOnline();
}

// ---------------------------------------------------------------- HUB SHELL
let onlineTab = 'home';
let onlineSub = null;         // e.g. { kind: 'room', code } | { kind: 'duel', game, opp }
let onlineFriendPrefill = '';
let onlineLbPeriod = 'week';
let onlineLbScope = 'friends';
let onlineFriendsSub = 'friends';
let onlineTicker = null;

const ONLINE_TABS = [
  { key: 'home', icon: '🏠', label: 'Ana' },
  { key: 'rooms', icon: '📚', label: 'Odalar' },
  { key: 'friends', icon: '👥', label: 'Arkadaşlar' },
  { key: 'board', icon: '🏆', label: 'Sıralama' },
  { key: 'arena', icon: '🎮', label: 'Arena' },
  { key: 'profile', icon: '🧑‍🎨', label: 'Profil' }
];

function openOnlineHub(tab) {
  if (tab) onlineTab = tab;
  onlineSub = null;
  let el = document.getElementById('onlineHub');
  if (!el) {
    el = document.createElement('div');
    el.id = 'onlineHub';
    el.className = 'fixed inset-0 z-[60] bg-warm-950 flex flex-col text-warm-100';
    el.style.paddingTop = 'env(safe-area-inset-top, 0px)';
    document.body.appendChild(el);
    watchAvatarStudio();
  }
  el.classList.remove('hidden');
  const lm = document.getElementById('launchMenu');
  if (lm) lm.classList.add('hidden');
  onlineState.mode = 'online';
  saveOnline();
  renderOnlineHub();
  clearInterval(onlineTicker);
  onlineTicker = setInterval(tickOnline, 1000);
}

function closeOnlineHub() {
  const el = document.getElementById('onlineHub');
  if (el) el.classList.add('hidden');
  clearInterval(onlineTicker);
  onlineState.mode = 'offline';
  saveOnline();
}

function onlineGo(tab) {
  onlineTab = tab;
  onlineSub = null;
  renderOnlineHub();
  const c = document.getElementById('onlineContent');
  if (c) c.scrollTop = 0;
}

function renderOnlineHub() {
  const el = document.getElementById('onlineHub');
  if (!el || el.classList.contains('hidden')) return;
  const p = myProfile();
  const navBtn = (t, side) => '<button type="button" onclick="onlineGo(\'' + t.key + '\')" class="' +
    (side ? 'w-full px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-extrabold ' : 'flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-bold ') +
    (onlineTab === t.key ? (side ? 'bg-terracotta-600 text-white' : 'text-terracotta-300') : (side ? 'text-warm-300 hover:bg-warm-800' : 'text-warm-400')) + '">' +
    '<span class="' + (side ? 'text-base' : 'text-lg leading-none') + '">' + t.icon + '</span><span>' + t.label + '</span></button>';
  el.innerHTML =
    '<header class="shrink-0 h-12 px-2 flex items-center gap-2 bg-warm-900 border-b border-warm-800">' +
      '<button type="button" onclick="closeOnlineHub()" class="h-9 px-2.5 rounded-xl bg-warm-800 hover:bg-warm-700 text-[11px] font-extrabold text-warm-100 shrink-0">🏠 <span class="hidden sm:inline">Odama Dön</span></button>' +
      '<div class="flex-1 min-w-0 flex items-center gap-1.5"><span class="text-sm font-extrabold text-white truncate">🌐 Çevrimiçi</span></div>' +
      '<span class="px-2 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 text-[11px] font-extrabold text-amber-200 shrink-0">🎟️ <span data-tickets></span></span>' +
      '<button type="button" onclick="onlineGo(\'profile\')" class="shrink-0">' + avatarImgHtml(myAvatarCfg(), 'w-9 h-9 rounded-xl ' + frameCls(onlineState.frame)) + '</button>' +
    '</header>' +
    (onlineState.bannerHidden ? '' : '<div class="shrink-0 px-3 py-1.5 bg-sky-950/60 border-b border-sky-800/60 flex items-center gap-2 text-[10px] text-sky-100"><span>🧪</span><span class="flex-1">Önizleme: sunucu bağlanana kadar arkadaşlar, odalar ve sıralamalar örnek verilerle gösterilir. Senin süren, skorların ve avatarın gerçek.</span><button type="button" onclick="onlineState.bannerHidden=true;saveOnline();renderOnlineHub()" class="px-1.5 font-extrabold">✕</button></div>') +
    '<div class="flex-1 min-h-0 flex">' +
      '<nav class="hidden lg:flex w-52 shrink-0 flex-col gap-1 p-2 border-r border-warm-800 bg-warm-900/50">' + ONLINE_TABS.map(t => navBtn(t, true)).join('') +
        '<div class="mt-auto p-2 rounded-xl bg-warm-900 border border-warm-800 text-[10px] text-warm-400">Kodun: <b class="text-warm-100 font-mono">' + p.code + '</b></div></nav>' +
      '<main id="onlineContent" class="flex-1 min-w-0 overflow-y-auto"><div class="max-w-4xl mx-auto p-3 pb-24 lg:pb-6">' + onlineTabHtml() + '</div></main>' +
    '</div>' +
    '<nav class="lg:hidden shrink-0 flex bg-warm-900 border-t border-warm-800" style="padding-bottom:env(safe-area-inset-bottom,0px)">' + ONLINE_TABS.filter(t => t.key !== 'profile').map(t => navBtn(t, false)).join('') + '</nav>';
  if (typeof renderTicketPills === 'function') renderTicketPills();
}

function onlineTabHtml() {
  if (onlineSub && onlineSub.kind === 'room') return onlineRoomHtml(onlineSub.code);
  if (onlineSub && onlineSub.kind === 'duel') return onlineDuelHtml(onlineSub);
  switch (onlineTab) {
    case 'rooms': return onlineRoomsHtml();
    case 'friends': return onlineFriendsHtml();
    case 'board': return onlineBoardHtml();
    case 'arena': return onlineArenaHtml();
    case 'profile': return onlineProfileHtml();
    default: return onlineHomeHtml();
  }
}

function sectionTitle(t, right) {
  return '<div class="flex items-center justify-between gap-2 mt-4 mb-2"><h3 class="text-xs font-extrabold uppercase tracking-wider text-warm-400">' + t + '</h3>' + (right || '') + '</div>';
}

function mmss(sec) {
  sec = Math.max(0, Math.floor(sec));
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}

function userStateHtml(u) {
  if (!u.online) return '<span class="text-[10px] text-warm-500">Çevrimdışı • bugün ' + fmtMinutes(u.todayMin) + '</span>';
  if (!u.studying) return '<span class="text-[10px] text-sage-300">● Çevrimiçi</span>';
  return '<span class="text-[10px] ' + (u.onBreak ? 'text-amber-300' : 'text-terracotta-300') + '">' + (u.onBreak ? '☕ Molada' : '🔥 Odakta') + ' • <span class="font-mono" data-fr-timer="' + u.phaseEnd + '">' + mmss((u.phaseEnd - Date.now()) / 1000) + '</span></span>';
}

// ---------------------------------------------------------------- HOME
function onlineHomeHtml() {
  const p = myProfile(), st = myStats();
  const friends = onlineState.friends.map(userById).filter(Boolean);
  const studyingNow = friends.filter(u => u.studying);
  const rank = boardRows('week', 'friends').findIndex(r => r.me) + 1;
  return '<div class="rounded-2xl bg-gradient-to-br from-warm-900 via-warm-900 to-sky-950/40 border border-warm-700 p-3 flex items-center gap-3">' +
      avatarImgHtml(myAvatarCfg(), 'w-16 h-16 rounded-2xl ' + frameCls(onlineState.frame)) +
      '<div class="flex-1 min-w-0"><div class="text-base font-extrabold text-white truncate">' + escapeHtml(p.name) + ' <span class="text-[10px] font-mono text-warm-400">' + p.code + '</span></div>' +
      '<div class="text-[11px] text-warm-300 truncate">' + escapeHtml(p.status) + '</div>' +
      '<div class="flex gap-1.5 mt-1 text-[10px]"><span class="px-1.5 py-0.5 rounded bg-warm-800">⏱️ ' + fmtMinutes(st.todayMin) + '</span><span class="px-1.5 py-0.5 rounded bg-warm-800">🔥 ' + st.streak + ' gün</span><span class="px-1.5 py-0.5 rounded bg-warm-800">🏆 #' + rank + ' haftalık</span></div></div>' +
    '</div>' +
    '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">' +
      quickAction('➕', 'Oda Kur', 'onlineCreateRoom()', 'bg-terracotta-600/20 border-terracotta-500/40') +
      quickAction('🔑', 'Koda Katıl', 'onlineGo(\'rooms\')', 'bg-sky-600/15 border-sky-500/40') +
      quickAction('🔗', 'Davet Linki', 'shareLink(inviteLink(\'arkadas\', myProfile().code), \'Benimle ders çalış! Arkadaş kodum ' + p.code + '\')', 'bg-sage-600/15 border-sage-500/40') +
      quickAction('⚔️', 'Düello', 'onlineGo(\'arena\')', 'bg-fuchsia-600/15 border-fuchsia-500/40') +
    '</div>' +
    '<div class="mt-3 rounded-2xl bg-warm-900 border border-warm-800 p-3 flex flex-wrap items-center gap-3">' +
      '<div class="text-3xl">📚</div><div class="flex-1" style="min-width:8.5rem"><div class="text-sm font-extrabold text-white">Sessiz Kütüphane</div><div class="text-[11px] text-warm-400">Herkese açık çalışma odası: gir, sessizce birlikte çalışın.</div></div>' +
      '<button type="button" onclick="onlineOpenRoom(\'SESSIZ\')" class="' + UI_BTN_PRIMARY + ' shrink-0">Kütüphaneye Gir</button>' +
    '</div>' +
    sectionTitle('Şu an çalışan arkadaşların (' + studyingNow.length + ')', '<button type="button" onclick="onlineGo(\'friends\')" class="text-[11px] font-bold text-terracotta-300">Tümü</button>') +
    (studyingNow.length ? '<div class="flex flex-col gap-1.5">' + studyingNow.map(u =>
      '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-warm-800">' + avatarImgHtml(userAvatarCfg(u), 'w-10 h-10 rounded-xl') +
      '<div class="flex-1 min-w-0"><div class="flex items-center gap-1.5 min-w-0"><span class="text-xs font-extrabold text-white truncate">' + u.name + '</span>' + subjectChipHtml(u.subject) + '</div>' + userStateHtml(u) + '</div>' +
      '<button type="button" onclick="onlineOpenRoom(\'' + friendRoomCode(u) + '\')" class="px-2.5 py-1.5 rounded-lg bg-warm-800 hover:bg-warm-700 text-[10px] font-extrabold text-warm-100 shrink-0">Yanına otur</button></div>').join('') + '</div>'
      : '<div class="text-[11px] text-warm-500">Şu an çalışan arkadaşın yok. Bir oda kurup davet et!</div>') +
    (onlineState.incomingDuels.length ? sectionTitle('Seni bekleyen düellolar') + '<div class="flex flex-col gap-1.5">' + onlineState.incomingDuels.map(duelInviteHtml).join('') + '</div>' : '') +
    sectionTitle('Grup hedefin') + onlineState.groups.slice(0, 1).map(groupCardHtml).join('');
}

function quickAction(icon, label, action, cls) {
  return '<button type="button" onclick="' + action.replace(/"/g, '&quot;') + '" class="rounded-xl border p-2.5 flex flex-col items-center gap-1 text-center active:scale-[0.98] transition ' + cls + '"><span class="text-xl leading-none">' + icon + '</span><span class="text-[11px] font-extrabold text-white">' + label + '</span></button>';
}

function friendRoomCode(u) { return 'F' + u.id.toUpperCase().replace('U', '') + 'ODA'.slice(0, 5 - u.id.length + 1); }

// ---------------------------------------------------------------- ROOMS
function onlineRoomsHtml() {
  return '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
      '<form onsubmit="event.preventDefault(); onlineOpenRoom(document.getElementById(\'roomCodeInput\').value)" class="rounded-2xl bg-warm-900 border border-sky-500/40 p-3 flex flex-col gap-2">' +
        '<div class="text-xs font-extrabold text-white">🔑 Oda koduyla katıl</div>' +
        '<input id="roomCodeInput" maxlength="6" placeholder="ÖR. K7P2QA" autocomplete="off" class="' + UI_INPUT + ' uppercase tracking-[0.3em] text-center text-base font-extrabold font-mono" />' +
        '<button type="submit" class="' + UI_BTN_ACCENT + '">Katıl</button></form>' +
      '<div class="rounded-2xl bg-warm-900 border border-terracotta-500/40 p-3 flex flex-col gap-2">' +
        '<div class="text-xs font-extrabold text-white">➕ Kendi odanı kur</div>' +
        '<p class="text-[11px] text-warm-400 flex-1">Oda kur, kodu ya da linki arkadaşlarına gönder. Aynı sayaçla birlikte çalışın; seansı birlikte bitirince herkese <b class="text-amber-300">+1 bilet</b>.</p>' +
        '<button type="button" onclick="onlineCreateRoom()" class="' + UI_BTN_PRIMARY + '">Oda Kur</button></div>' +
    '</div>' +
    (onlineState.myRooms.length ? sectionTitle('Odalarım') + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + onlineState.myRooms.map(roomCardHtml).join('') + '</div>' : '') +
    sectionTitle('Herkese açık kütüphaneler') + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + PUBLIC_ROOMS.map(roomCardHtml).join('') + '</div>';
}

function roomCardHtml(room) {
  const t = roomTimer(room);
  const mem = roomMembers(room).slice(0, 4);
  return '<button type="button" onclick="onlineOpenRoom(\'' + room.code + '\')" class="text-left rounded-2xl bg-warm-900 border border-warm-800 hover:border-terracotta-400 p-3 flex flex-col gap-2 transition">' +
    '<div class="flex items-center gap-2 min-w-0"><span class="text-2xl shrink-0">' + room.emoji + '</span><div class="min-w-0 flex-1"><div class="text-xs font-extrabold text-white truncate">' + escapeHtml(room.name) + '</div>' +
    '<div class="text-[10px] text-warm-400 truncate">' + t.tech.icon + ' ' + escapeHtml(t.tech.shortName) + ' • ' + (room.private ? '🔒 Özel' : '🌍 Açık') + ' • ' + room.code + '</div></div>' +
    '<span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold ' + (t.work ? 'bg-terracotta-500/20 text-terracotta-200' : 'bg-sage-500/20 text-sage-200') + '">' + (t.work ? '🔥 ' : '☕ ') + '<span data-room-timer="' + room.code + '">' + mmss(t.left) + '</span></span></div>' +
    '<div class="flex items-center gap-1"><div class="flex -space-x-2">' + mem.map(u => avatarImgHtml(userAvatarCfg(u), 'w-7 h-7 rounded-lg border-2 border-warm-900')).join('') + '</div>' +
    '<span class="text-[10px] text-warm-300 ml-1.5">' + roomPeopleCount(room) + ' kişi</span><span class="ml-auto flex gap-1">' + (room.tags || []).map(tg => '<span class="px-1.5 py-0.5 rounded bg-warm-800 text-[9px] text-warm-300">' + tg + '</span>').join('') + '</span></div>' +
  '</button>';
}

function onlineCreateRoom() {
  const techs = typeof STUDY_TECHNIQUES !== 'undefined' ? STUDY_TECHNIQUES : [];
  const body = appSheet('sheetRoomCreate', '➕ Oda Kur');
  body.innerHTML = '<form onsubmit="saveNewRoom(event)" class="flex flex-col gap-2.5">' +
    '<label class="text-[10px] font-bold text-warm-400">Oda adı<input id="nrName" maxlength="32" required value="' + escapeHtml(tr(myProfile().name + '\'in Odası')) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
    '<label class="text-[10px] font-bold text-warm-400">Çalışma tekniği (herkes aynı sayaçla çalışır)<select id="nrTech" class="' + UI_INPUT + ' mt-0.5">' + techs.map(t => '<option value="' + t.id + '"' + (t.id === quickStartTechId() ? ' selected' : '') + '>' + t.icon + ' ' + escapeHtml(t.shortName) + ' (' + t.workMin + '/' + t.breakMin + ')</option>').join('') + '</select></label>' +
    '<div class="grid grid-cols-2 gap-2">' +
      '<label class="text-[10px] font-bold text-warm-400">Görünürlük<select id="nrPrivate" class="' + UI_INPUT + ' mt-0.5"><option value="1">🔒 Sadece kodla</option><option value="0">🌍 Herkese açık</option></select></label>' +
      '<label class="text-[10px] font-bold text-warm-400">Kişi sınırı<select id="nrMax" class="' + UI_INPUT + ' mt-0.5">' + [2, 4, 6, 10, 20, 50].map(n => '<option' + (n === 6 ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
    '</div>' +
    '<label class="flex items-center gap-2 text-xs text-warm-200"><input id="nrCam" type="checkbox" class="w-4 h-4 accent-sage-500" checked />🤫 Sessiz oda: sohbet yok, sadece emoji tepkileri</label>' +
    '<button type="submit" class="' + UI_BTN_PRIMARY + '">Odayı Kur ve Linki Al</button></form>';
}

function saveNewRoom(ev) {
  ev.preventDefault();
  const room = {
    code: randomCode(), name: document.getElementById('nrName').value.trim() || 'Çalışma Odası',
    tech: document.getElementById('nrTech').value, private: document.getElementById('nrPrivate').value === '1',
    max: Number(document.getElementById('nrMax').value), emoji: '🛋️', tags: ['Benim'], base: 1, owner: true
  };
  onlineState.myRooms.unshift(room);
  onlineState.myRooms = onlineState.myRooms.slice(0, 6);
  saveOnline();
  closeAppSheet('sheetRoomCreate');
  onlineOpenRoom(room.code);
  appToast('🛋️ Oda kuruldu! Kodu: <b>' + room.code + '</b>');
}

function onlineOpenRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { appToast('Oda kodu en az 4 karakter olmalı'); return; }
  if (document.getElementById('onlineHub') == null || document.getElementById('onlineHub').classList.contains('hidden')) openOnlineHub('rooms');
  onlineTab = 'rooms';
  onlineSub = { kind: 'room', code };
  renderOnlineHub();
}

function roomByCode(code) {
  return onlineState.myRooms.find(r => r.code === code) || publicRoomByCode(code) || sampleRoom(code);
}

function onlineRoomHtml(code) {
  const room = roomByCode(code);
  const t = roomTimer(room);
  const members = roomMembers(room);
  const inRoom = onlineState.activeRoom === room.code;
  const me = { me: true, name: myProfile().name, cfg: myAvatarCfg() };
  const desk = (u, isMe) => {
    const cfg = isMe ? me.cfg : userAvatarCfg(u);
    const r = isMe ? null : seededRand('desk' + u.id + room.code);
    const onBreak = isMe ? !t.work : (r() < 0.15 || !t.work);
    const subj = isMe ? (typeof lastSubjectUsed !== 'undefined' ? lastSubjectUsed : '') : u.subject;
    return '<div class="rounded-xl ' + (isMe ? 'bg-terracotta-950/50 border-terracotta-500/50' : 'bg-warm-900 border-warm-800') + ' border p-2 flex flex-col items-center gap-1 text-center min-w-0">' +
      '<div class="relative">' + avatarImgHtml(cfg, 'w-14 h-14 rounded-xl ' + (isMe ? frameCls(onlineState.frame) : '')) +
      '<span class="absolute -bottom-1 -right-1 text-sm">' + (onBreak ? '☕' : '🔥') + '</span></div>' +
      '<div class="text-[11px] font-extrabold text-white truncate w-full">' + escapeHtml(isMe ? me.name + ' (sen)' : u.name) + '</div>' +
      (subj ? subjectChipHtml(subj) : '<span class="text-[9px] text-warm-500">—</span>') +
      '<div class="text-[9px] text-warm-400">' + (isMe ? fmtMinutes(myStats().todayMin) : fmtMinutes(u.todayMin)) + ' bugün</div></div>';
  };
  return '<button type="button" onclick="onlineSub=null; renderOnlineHub()" class="text-[11px] font-bold text-warm-400 mb-2">◀ Odalar</button>' +
    '<div class="rounded-2xl border border-warm-700 bg-gradient-to-br from-warm-900 to-terracotta-950/40 p-3">' +
      '<div class="flex items-center gap-2 min-w-0"><span class="text-3xl shrink-0">' + room.emoji + '</span><div class="flex-1 min-w-0"><div class="text-base font-extrabold text-white truncate">' + escapeHtml(room.name) + '</div>' +
      '<div class="text-[11px] text-warm-400">' + roomPeopleCount(room) + ' kişi • ' + t.tech.icon + ' ' + escapeHtml(t.tech.shortName) + ' • Kod: <b class="font-mono text-warm-100 tracking-widest">' + room.code + '</b></div></div>' +
      '<button type="button" onclick="shareLink(inviteLink(\'oda\', \'' + room.code + '\'), \'' + escapeHtml(room.name).replace(/'/g, '') + ' odasında benimle ders çalış! Kod: ' + room.code + '\')" class="' + UI_BTN_GHOST + ' shrink-0">🔗 Davet</button></div>' +
      '<div class="mt-3 flex items-center gap-3">' +
        '<div class="flex-1 rounded-xl bg-warm-950/80 border border-warm-800 p-2 text-center"><div class="text-[10px] font-bold ' + (t.work ? 'text-terracotta-300' : 'text-sage-300') + '">' + (t.work ? '🔥 ORTAK ODAK' : '☕ ORTAK MOLA') + '</div>' +
        '<div class="font-mono-timer text-3xl sm:text-4xl font-extrabold text-white" data-room-timer="' + room.code + '">' + mmss(t.left) + '</div></div>' +
        '<div class="flex flex-col gap-1.5 shrink-0">' +
          (inRoom ? '<span class="px-3 py-2 rounded-xl bg-sage-600/20 border border-sage-500/40 text-sage-200 text-xs font-extrabold text-center">✓ Bu odadasın</span><button type="button" onclick="leaveOnlineRoom()" class="' + UI_BTN_GHOST + '">Odadan çık</button>'
            : '<button type="button" onclick="joinOnlineRoom(\'' + room.code + '\')" class="' + UI_BTN_PRIMARY + '">▶ Birlikte Çalış</button>') +
        '</div></div>' +
      '<div class="mt-2 text-[10px] text-amber-200/90">🎟️ Bu odada seansını tamamlarsan +1 bonus bilet kazanırsın.</div>' +
    '</div>' +
    '<div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">' + ['👏', '🔥', '💪', '☕', '🧠', '🎉'].map(e => '<button type="button" onclick="roomReact(\'' + e + '\')" class="shrink-0 w-11 h-11 rounded-xl bg-warm-900 border border-warm-800 text-xl active:scale-90 transition">' + e + '</button>').join('') +
      '<span class="text-[10px] text-warm-500 shrink-0 ml-1">Sessiz oda: sadece tepki</span></div>' +
    '<div id="roomReactLayer" class="pointer-events-none fixed inset-0 z-[65]"></div>' +
    sectionTitle('Masalar (' + (members.length + 1) + ')') +
    '<div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">' + desk(null, true) + members.map(u => desk(u, false)).join('') + '</div>';
}

function joinOnlineRoom(code) {
  const room = roomByCode(code);
  onlineState.activeRoom = room.code;
  saveOnline();
  renderRoomBadge();
  closeOnlineHub();
  onlineState.mode = 'online';
  saveOnline();
  if (typeof selectTechnique === 'function' && !(typeof sessionInProgress === 'function' && sessionInProgress())) selectTechnique(room.tech || quickStartTechId(), true);
  appToast('📚 ' + escapeHtml(room.name) + ' odasında çalışıyorsun');
}

function leaveOnlineRoom() {
  onlineState.activeRoom = null;
  saveOnline();
  renderRoomBadge();
  renderOnlineHub();
}

function renderRoomBadge() {
  const el = document.getElementById('roomOnlineBadge');
  if (!el) return;
  const code = onlineState.activeRoom;
  if (!code) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  const room = roomByCode(code);
  el.classList.remove('hidden');
  el.innerHTML = '<button type="button" onclick="openOnlineHub(); onlineOpenRoom(\'' + code + '\')" class="pointer-events-auto flex items-center gap-1.5 bg-sky-950/85 backdrop-blur-md border border-sky-500/50 rounded-xl px-2 py-1 shadow-lg text-[10px] font-bold text-sky-100">' +
    '<span class="w-2 h-2 rounded-full bg-sage-400 animate-pulse"></span>🌐 ' + escapeHtml(room.name) + ' • ' + roomPeopleCount(room) + ' kişi</button>';
}

function roomReact(emoji) {
  const layer = document.getElementById('roomReactLayer');
  if (!layer) return;
  const s = document.createElement('span');
  s.textContent = emoji;
  s.className = 'room-react';
  s.style.left = (20 + Math.random() * 60) + '%';
  layer.appendChild(s);
  setTimeout(() => s.remove(), 1800);
}

// Called by js/session_flow.js when a focus session completes.
function onlineRoomBonus() {
  if (!onlineState.activeRoom || typeof ticketEarn !== 'function') return 0;
  return ticketEarn(1);
}

// ---------------------------------------------------------------- FRIENDS & GROUPS
function onlineFriendsHtml() {
  const p = myProfile();
  const tabs = [['friends', '👥 Arkadaşlar'], ['requests', '📨 İstekler' + (onlineState.incoming.length ? ' (' + onlineState.incoming.length + ')' : '')], ['groups', '🧑‍🤝‍🧑 Gruplar']];
  let html = '<div class="flex gap-1 mb-3">' + tabs.map(([k, l]) => '<button type="button" onclick="onlineFriendsSub=\'' + k + '\'; renderOnlineHub()" class="flex-1 py-1.5 rounded-lg text-[11px] font-extrabold ' + (onlineFriendsSub === k ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-300') + '">' + l + '</button>').join('') + '</div>';
  if (onlineFriendsSub === 'groups') return html + onlineGroupsHtml();
  html += '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-3 flex flex-col sm:flex-row gap-2 sm:items-center">' +
    '<div class="flex-1 min-w-0"><div class="text-[10px] text-warm-400">Arkadaş kodun</div><div class="text-lg font-extrabold font-mono text-white tracking-widest">' + p.code + '</div></div>' +
    '<div class="flex gap-1.5"><button type="button" onclick="copyText(myProfile().code, \'📋 Kodun kopyalandı\')" class="' + UI_BTN_GHOST + '">📋 Kopyala</button>' +
    '<button type="button" onclick="shareLink(inviteLink(\'arkadas\', myProfile().code), \'Benimle ders çalış! Arkadaş kodum ' + p.code + '\')" class="' + UI_BTN_ACCENT + '">🔗 Link Gönder</button></div></div>' +
    '<form onsubmit="event.preventDefault(); addFriendByCode()" class="mt-2 flex gap-1.5"><input id="friendCodeInput" value="' + escapeHtml(onlineFriendPrefill) + '" placeholder="Arkadaş kodu (#AB12C) veya kullanıcı adı" class="' + UI_INPUT + ' flex-1" /><button class="' + UI_BTN_PRIMARY + ' shrink-0">Ekle</button></form>';
  if (onlineFriendsSub === 'requests') {
    return html + sectionTitle('Gelen istekler') + (onlineState.incoming.length ? onlineState.incoming.map(id => {
      const u = userById(id);
      return '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-warm-800 mb-1.5">' + avatarImgHtml(userAvatarCfg(u), 'w-10 h-10 rounded-xl') +
        '<div class="flex-1 min-w-0"><div class="text-xs font-extrabold text-white">' + u.name + ' <span class="text-[10px] text-warm-500">@' + u.handle + '</span></div><div class="text-[10px] text-warm-400 truncate">' + escapeHtml(u.status) + '</div></div>' +
        '<button type="button" onclick="answerFriend(\'' + id + '\', true)" class="px-2.5 py-1.5 rounded-lg bg-sage-600 text-white text-[11px] font-extrabold">Kabul</button>' +
        '<button type="button" onclick="answerFriend(\'' + id + '\', false)" class="px-2.5 py-1.5 rounded-lg bg-warm-800 text-warm-300 text-[11px] font-extrabold">✕</button></div>';
    }).join('') : '<div class="text-[11px] text-warm-500">Bekleyen istek yok.</div>') +
      (onlineState.sent.length ? sectionTitle('Gönderdiklerin') + onlineState.sent.map(s => '<div class="flex items-center justify-between p-2 rounded-xl bg-warm-900 border border-warm-800 mb-1.5 text-[11px]"><span class="font-mono text-warm-100">' + escapeHtml(s) + '</span><span class="text-warm-500">⏳ Onay bekliyor</span></div>').join('') : '');
  }
  const friends = onlineState.friends.map(userById).filter(Boolean).sort((a, b) => (b.studying - a.studying) || (b.online - a.online) || b.todayMin - a.todayMin);
  return html + sectionTitle('Arkadaşların (' + friends.length + ')') + '<div class="flex flex-col gap-1.5">' + friends.map(u =>
    '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-warm-800">' +
      '<div class="relative shrink-0">' + avatarImgHtml(userAvatarCfg(u), 'w-11 h-11 rounded-xl') + '<span class="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-warm-900 ' + (u.online ? 'bg-sage-400' : 'bg-warm-600') + '"></span></div>' +
      '<div class="flex-1 min-w-0"><div class="flex items-center gap-1.5 min-w-0"><span class="text-xs font-extrabold text-white truncate">' + u.name + '</span><span class="text-[10px] text-amber-300 shrink-0">🔥' + u.streak + '</span>' + (u.studying ? subjectChipHtml(u.subject) : '') + '</div>' + userStateHtml(u) + '</div>' +
      '<div class="flex gap-1 shrink-0">' +
        '<button type="button" onclick="nudgeFriend(\'' + u.id + '\')" class="w-9 h-9 rounded-lg bg-warm-800 hover:bg-warm-700 text-sm" title="Dürt">👋</button>' +
        '<button type="button" onclick="startDuelPick(null, \'' + u.id + '\')" class="w-9 h-9 rounded-lg bg-warm-800 hover:bg-warm-700 text-sm" title="Düello">⚔️</button>' +
        (u.studying ? '<button type="button" onclick="onlineOpenRoom(\'' + friendRoomCode(u) + '\')" class="w-9 h-9 rounded-lg bg-sage-600/30 hover:bg-sage-600/50 text-sm" title="Odasına git">📚</button>' : '') +
      '</div></div>').join('') + '</div>';
}

function addFriendByCode() {
  const v = (document.getElementById('friendCodeInput').value || '').trim();
  if (v.length < 3) { appToast('Kod veya kullanıcı adı gir'); return; }
  if (v.toUpperCase() === myProfile().code) { appToast('Bu senin kendi kodun 🙂'); return; }
  ONLINE_API.sendFriendRequest(v);
  if (!onlineState.sent.includes(v)) onlineState.sent.unshift(v);
  onlineFriendPrefill = '';
  saveOnline();
  onlineFriendsSub = 'requests';
  renderOnlineHub();
  appToast('📨 İstek gönderildi. Kabul edince arkadaş listende görünecek.');
}

function answerFriend(id, ok) {
  onlineState.incoming = onlineState.incoming.filter(x => x !== id);
  if (ok && !onlineState.friends.includes(id)) onlineState.friends.push(id);
  saveOnline();
  renderOnlineHub();
  appToast(ok ? '🤝 ' + userById(id).name + ' artık arkadaşın' : 'İstek reddedildi');
}

function nudgeFriend(id) {
  const u = userById(id);
  appToast('👋 ' + u.name + ' dürtüldü: "Hadi bir seans yapalım!"');
}

function groupCardHtml(g) {
  const members = g.members.map(userById).filter(Boolean);
  const meWeek = myStats().weekMin;
  const rows = [{ name: myProfile().name + ' (sen)', cfg: myAvatarCfg(), min: meWeek, me: true }].concat(members.map(u => ({ name: u.name, cfg: userAvatarCfg(u), min: u.weekMin })))
    .sort((a, b) => b.min - a.min);
  const goal = g.goalHours * 60;
  const total = rows.reduce((s, r) => s + r.min, 0);
  return '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-3">' +
    '<div class="flex items-center gap-2"><div class="flex-1 min-w-0"><div class="text-sm font-extrabold text-white truncate">' + escapeHtml(g.name) + '</div><div class="text-[10px] text-warm-400">Haftalık hedef: kişi başı ' + g.goalHours + ' saat • Kod: <b class="font-mono text-warm-200">' + g.code + '</b></div></div>' +
    '<button type="button" onclick="shareLink(inviteLink(\'grup\', \'' + g.code + '\'), \'' + escapeHtml(g.name).replace(/'/g, '') + ' grubuna katıl!\')" class="' + UI_BTN_GHOST + ' shrink-0">🔗</button></div>' +
    '<div class="mt-2 text-[10px] text-warm-400">Grup toplamı: <b class="text-white">' + fmtMinutes(total) + '</b></div>' +
    '<div class="mt-2 flex flex-col gap-1.5">' + rows.map(r =>
      '<div class="flex items-center gap-2">' + avatarImgHtml(r.cfg, 'w-7 h-7 rounded-lg') + '<span class="w-20 text-[11px] truncate ' + (r.me ? 'font-extrabold text-terracotta-200' : 'text-warm-200') + '">' + escapeHtml(r.name) + '</span>' +
      '<div class="flex-1 h-2 rounded-full bg-warm-800 overflow-hidden"><div class="h-full ' + (r.min >= goal ? 'bg-sage-400' : 'bg-terracotta-500') + '" style="width:' + Math.min(100, r.min / goal * 100) + '%"></div></div>' +
      '<span class="w-14 text-right text-[10px] text-warm-300">' + fmtMinutes(r.min) + '</span></div>').join('') + '</div></div>';
}

function onlineGroupsHtml() {
  return '<div class="flex flex-col gap-2">' + onlineState.groups.map(groupCardHtml).join('') +
    '<form onsubmit="event.preventDefault(); createGroup()" class="rounded-2xl bg-warm-900 border border-dashed border-warm-700 p-3 flex flex-col gap-2">' +
      '<div class="text-xs font-extrabold text-white">➕ Çalışma grubu kur</div>' +
      '<input id="grpName" maxlength="30" required placeholder="Grup adı (ör. Tıpçılar 🩺)" class="' + UI_INPUT + '" />' +
      '<label class="text-[10px] font-bold text-warm-400">Haftalık kişi başı hedef<select id="grpGoal" class="' + UI_INPUT + ' mt-0.5">' + [10, 15, 20, 25, 30, 40].map(n => '<option value="' + n + '"' + (n === 20 ? ' selected' : '') + '>' + n + ' saat</option>').join('') + '</select></label>' +
      '<button class="' + UI_BTN_PRIMARY + '">Grubu Kur</button></form>' +
    '<form onsubmit="event.preventDefault(); appToast(\'📨 Gruba katılma isteği gönderildi\')" class="flex gap-1.5"><input placeholder="Grup kodu" maxlength="6" class="' + UI_INPUT + ' flex-1 uppercase font-mono" /><button class="' + UI_BTN_GHOST + '">Katıl</button></form></div>';
}

function createGroup() {
  const name = document.getElementById('grpName').value.trim();
  if (!name) return;
  onlineState.groups.unshift({ id: 'g' + Date.now(), name, code: randomCode(), goalHours: Number(document.getElementById('grpGoal').value), members: onlineState.friends.slice(0, 2) });
  saveOnline();
  renderOnlineHub();
  appToast('🧑‍🤝‍🧑 Grup kuruldu, kodu paylaşabilirsin');
}

// ---------------------------------------------------------------- LEADERBOARD
function boardRows(period, scope) {
  const key = period === 'day' ? 'todayMin' : period === 'month' ? 'monthMin' : 'weekMin';
  let pool = ONLINE_USERS;
  if (scope === 'friends') pool = onlineState.friends.map(userById).filter(Boolean);
  else if (scope === 'exam') {
    const ex = typeof examPrimary === 'function' ? examPrimary() : null;
    const type = ex ? ex.type : 'yks';
    pool = ONLINE_USERS.filter(u => u.exam === type);
  }
  const st = myStats();
  const rows = pool.map(u => ({ id: u.id, name: u.name, cfg: userAvatarCfg(u), min: u[key] * (scope === 'all' ? 1.6 : 1), streak: u.streak }));
  rows.push({ me: true, name: myProfile().name, cfg: myAvatarCfg(), min: st[key], streak: st.streak });
  return rows.sort((a, b) => b.min - a.min);
}

function onlineBoardHtml() {
  const chip = (cur, val, label, setter) => '<button type="button" onclick="' + setter + '=\'' + val + '\'; renderOnlineHub()" class="flex-1 py-1.5 rounded-lg text-[11px] font-extrabold ' + (cur === val ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-300') + '">' + label + '</button>';
  const ex = typeof examPrimary === 'function' ? examPrimary() : null;
  const rows = boardRows(onlineLbPeriod, onlineLbScope);
  const myIdx = rows.findIndex(r => r.me);
  const top = rows.slice(0, 3);
  const podiumOrder = [top[1], top[0], top[2]].filter(Boolean);
  const heights = { 0: 'h-24', 1: 'h-16', 2: 'h-12' };
  return '<div class="flex gap-1 mb-1.5">' + chip(onlineLbPeriod, 'day', 'Bugün', 'onlineLbPeriod') + chip(onlineLbPeriod, 'week', 'Bu Hafta', 'onlineLbPeriod') + chip(onlineLbPeriod, 'month', 'Bu Ay', 'onlineLbPeriod') + '</div>' +
    '<div class="flex gap-1 mb-3">' + chip(onlineLbScope, 'friends', '👥 Arkadaşlar', 'onlineLbScope') + chip(onlineLbScope, 'exam', '🎯 ' + (ex ? escapeHtml(ex.name) : 'YKS') + ' adayları', 'onlineLbScope') + chip(onlineLbScope, 'all', '🌍 Genel', 'onlineLbScope') + '</div>' +
    '<div class="flex items-end justify-center gap-2 sm:gap-4 mb-3 pt-4">' + podiumOrder.map(r => {
      const place = rows.indexOf(r);
      return '<div class="flex flex-col items-center gap-1 w-24 sm:w-28">' + (place === 0 ? '<span class="text-xl">👑</span>' : '') +
        avatarImgHtml(r.cfg, (place === 0 ? 'w-16 h-16' : 'w-12 h-12') + ' rounded-2xl ' + (r.me ? 'ring-2 ring-terracotta-400' : '')) +
        '<div class="text-[11px] font-extrabold text-white truncate max-w-full">' + escapeHtml(r.name) + '</div><div class="text-[10px] text-warm-300">' + fmtMinutes(r.min) + '</div>' +
        '<div class="w-full ' + heights[place] + ' rounded-t-xl flex items-start justify-center pt-1 text-lg font-extrabold ' + (place === 0 ? 'bg-yellow-500/30 text-yellow-200' : place === 1 ? 'bg-slate-400/25 text-slate-200' : 'bg-orange-700/30 text-orange-200') + '">' + (place + 1) + '</div></div>';
    }).join('') + '</div>' +
    '<div class="flex flex-col gap-1">' + rows.slice(3, 20).map((r, i) => boardRowHtml(r, i + 4)).join('') + '</div>' +
    (myIdx >= 20 ? '<div class="mt-1 text-center text-warm-600">⋯</div>' + boardRowHtml(rows[myIdx], myIdx + 1) : '') +
    '<div class="sticky bottom-0 mt-3 rounded-xl bg-terracotta-950/90 backdrop-blur border border-terracotta-500/50 p-2 flex items-center gap-2 text-xs">' +
      '<span class="font-extrabold text-terracotta-200">Sen: #' + (myIdx + 1) + '</span><span class="text-warm-300">' + fmtMinutes(rows[myIdx].min) + '</span>' +
      (myIdx > 0 ? '<span class="ml-auto text-[10px] text-warm-400">Bir üstteki ' + escapeHtml(rows[myIdx - 1].name) + ' ile arandaki fark: <b class="text-white">' + fmtMinutes(rows[myIdx - 1].min - rows[myIdx].min) + '</b></span>' : '<span class="ml-auto text-[10px] text-yellow-200">Zirvedesin! 👑</span>') + '</div>';
}

function boardRowHtml(r, place) {
  return '<div class="flex items-center gap-2 p-1.5 rounded-xl ' + (r.me ? 'bg-terracotta-950/60 border border-terracotta-500/50' : 'bg-warm-900 border border-warm-800') + '">' +
    '<span class="w-7 text-center text-xs font-extrabold text-warm-400">' + place + '</span>' + avatarImgHtml(r.cfg, 'w-8 h-8 rounded-lg') +
    '<span class="flex-1 min-w-0 text-xs font-bold truncate ' + (r.me ? 'text-terracotta-100' : 'text-warm-100') + '">' + escapeHtml(r.name) + (r.me ? ' (sen)' : '') + '</span>' +
    '<span class="text-[10px] text-amber-300">🔥' + r.streak + '</span><span class="w-16 text-right text-[11px] font-extrabold text-white">' + fmtMinutes(r.min) + '</span></div>';
}

// ---------------------------------------------------------------- ARENA (GAMES)
function gameMetric(id) {
  const low = { reaction: 'ms', mines: 'sn', sudoku: 'sn', slide: 'hamle', memory: 'hamle' };
  return low[id] ? { better: 'low', unit: low[id] } : { better: 'high', unit: 'puan' };
}

function myBest(id) { return typeof ticketState !== 'undefined' ? ticketState.best[id] : undefined; }

function gameLeader(id) {
  const m = gameMetric(id);
  const users = onlineState.friends.map(userById).filter(Boolean);
  return users.sort((a, b) => m.better === 'high' ? b.best[id] - a.best[id] : a.best[id] - b.best[id])[0];
}

function onlineArenaHtml() {
  const games = typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : [];
  const wordle = wordleTodaySummary();
  return '<div class="rounded-2xl bg-gradient-to-br from-fuchsia-950/50 via-warm-900 to-warm-900 border border-fuchsia-500/40 p-3 flex items-center gap-3">' +
      '<span class="text-3xl">⚔️</span><div class="flex-1 min-w-0"><div class="text-sm font-extrabold text-white">Arena</div><div class="text-[11px] text-warm-300">Arkadaşına düello at: aynı oyunu oynarsınız, skorlar karşılaştırılır. Düello 1 🎟️ bilet. Başlayan tur asla kesilmez.</div></div></div>' +
    (onlineState.incomingDuels.length ? sectionTitle('Gelen düellolar') + '<div class="flex flex-col gap-1.5">' + onlineState.incomingDuels.map(duelInviteHtml).join('') + '</div>' : '') +
    sectionTitle('🔤 Günün Kelimesi Yarışı') +
    '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-3"><div class="text-[11px] text-warm-300 mb-2">Bugünün kelimesini arkadaşların kaç denemede buldu? (biletsiz)</div>' +
      '<div class="flex flex-col gap-1">' + wordleRaceRows(wordle).map(r =>
        '<div class="flex items-center gap-2 text-[11px]">' + avatarImgHtml(r.cfg, 'w-7 h-7 rounded-lg') + '<span class="flex-1 truncate ' + (r.me ? 'font-extrabold text-terracotta-200' : 'text-warm-200') + '">' + escapeHtml(r.name) + '</span>' +
        '<span class="flex gap-0.5">' + [1, 2, 3, 4, 5, 6].map(n => '<span class="w-3 h-3 rounded-sm ' + (r.tries && n <= r.tries ? (n === r.tries && r.won ? 'bg-sage-500' : 'bg-amber-600') : 'bg-warm-800') + '"></span>').join('') + '</span>' +
        '<span class="w-16 text-right font-bold ' + (r.won ? 'text-sage-300' : 'text-warm-500') + '">' + (r.won ? r.tries + '/6' : r.tries ? 'bilemedi' : 'oynamadı') + '</span></div>').join('') + '</div>' +
      '<button type="button" onclick="closeOnlineHub(); openBreakGame(\'wordle\')" class="' + UI_BTN_ACCENT + ' w-full mt-2">' + (wordle.played ? 'Sonucuma Bak' : 'Hemen Oyna') + '</button></div>' +
    sectionTitle('Tüm oyunlar') +
    '<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">' + games.map(g => {
      const leader = gameLeader(g.id);
      const m = gameMetric(g.id);
      const mine = myBest(g.id);
      return '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-2.5 flex flex-col gap-1.5 min-w-0">' +
        '<div class="flex items-center gap-1.5"><span class="text-2xl leading-none">' + g.icon + '</span><span class="text-xs font-extrabold text-white truncate">' + g.name + '</span></div>' +
        (leader && g.id !== 'wordle' ? '<div class="text-[10px] text-warm-400 truncate">👑 ' + leader.name + ': <b class="text-warm-100">' + leader.best[g.id] + ' ' + m.unit + '</b></div>' : '<div class="text-[10px] text-warm-500">Günlük yarış</div>') +
        '<div class="text-[10px] text-warm-400">Senin rekorun: <b class="text-amber-300">' + (mine != null ? mine + ' ' + m.unit : '—') + '</b></div>' +
        '<div class="flex gap-1 mt-auto">' +
          (g.id === 'wordle' ? '<button type="button" onclick="closeOnlineHub(); openBreakGame(\'wordle\')" class="flex-1 py-1.5 rounded-lg bg-sage-600 text-white text-[10px] font-extrabold">Oyna</button>'
            : '<button type="button" onclick="startDuelPick(\'' + g.id + '\')" class="flex-1 py-1.5 rounded-lg bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white text-[10px] font-extrabold">⚔️ Düello</button>') +
          '<button type="button" onclick="showGameBoard(\'' + g.id + '\')" class="px-2 py-1.5 rounded-lg bg-warm-800 text-[10px] font-extrabold" title="Sıralama">🏆</button>' +
        '</div></div>';
    }).join('') + '</div>' +
    (onlineState.duels.length ? sectionTitle('Düello geçmişin') + '<div class="flex flex-col gap-1">' + onlineState.duels.slice(0, 10).map(d => {
      const u = userById(d.opp), g = games.find(x => x.id === d.game) || {};
      return '<div class="flex items-center gap-2 p-1.5 rounded-xl bg-warm-900 border border-warm-800 text-[11px]"><span>' + (g.icon || '🎮') + '</span><span class="flex-1 truncate text-warm-200">' + (g.name || d.game) + ' vs ' + (u ? u.name : '?') + '</span><span class="text-warm-400">' + d.mine + ' – ' + d.theirs + '</span>' +
        '<span class="w-16 text-right font-extrabold ' + (d.result === 'win' ? 'text-sage-300' : d.result === 'lose' ? 'text-rose-300' : 'text-warm-300') + '">' + (d.result === 'win' ? 'Kazandın' : d.result === 'lose' ? 'Kaybettin' : 'Berabere') + '</span></div>';
    }).join('') + '</div>' : '');
}

function wordleTodaySummary() {
  try {
    const st = JSON.parse(localStorage.getItem(typeof bgWordleKey === 'function' ? bgWordleKey('bg_wordle_day_v2') : 'bg_wordle_day_v2') || 'null');
    const g = st && st.day === (typeof bgTodayNum === 'function' ? bgTodayNum() : -1) && st.games[0];
    if (!g) return { played: false };
    return { played: g.done, won: g.won, tries: g.guesses.length };
  } catch (e) { return { played: false }; }
}

function wordleRaceRows(mine) {
  const day = typeof bgTodayNum === 'function' ? bgTodayNum() : 0;
  const rows = onlineState.friends.map(userById).filter(Boolean).map(u => {
    const r = seededRand('wordle' + u.id + day);
    const played = r() < 0.75, won = played && r() < 0.85;
    return { name: u.name, cfg: userAvatarCfg(u), tries: played ? (won ? 2 + Math.floor(r() * 5) : 6) : 0, won };
  });
  rows.push({ me: true, name: myProfile().name + ' (sen)', cfg: myAvatarCfg(), tries: mine.played || mine.tries ? mine.tries : 0, won: !!mine.won });
  return rows.sort((a, b) => (b.won - a.won) || ((a.tries || 9) - (b.tries || 9)));
}

function showGameBoard(id) {
  const g = (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).find(x => x.id === id) || { name: id, icon: '🎮' };
  const m = gameMetric(id);
  const rows = ONLINE_USERS.map(u => ({ name: u.name, cfg: userAvatarCfg(u), v: u.best[id], friend: onlineState.friends.includes(u.id) }));
  const mine = myBest(id);
  if (mine != null) rows.push({ name: myProfile().name, cfg: myAvatarCfg(), v: mine, me: true });
  rows.sort((a, b) => m.better === 'high' ? b.v - a.v : a.v - b.v);
  const body = appSheet('sheetGameBoard', g.icon + ' ' + g.name + ' • Haftalık Sıralama');
  body.innerHTML = '<div class="flex flex-col gap-1">' + rows.slice(0, 25).map((r, i) =>
    '<div class="flex items-center gap-2 p-1.5 rounded-xl ' + (r.me ? 'bg-terracotta-950/60 border border-terracotta-500/50' : 'bg-warm-950/70 border border-warm-800') + '"><span class="w-6 text-center text-xs font-extrabold text-warm-400">' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</span>' +
    avatarImgHtml(r.cfg, 'w-8 h-8 rounded-lg') + '<span class="flex-1 truncate text-xs font-bold text-warm-100">' + escapeHtml(r.name) + (r.me ? ' (sen)' : r.friend ? ' 👥' : '') + '</span><span class="text-xs font-extrabold text-white">' + r.v + ' ' + m.unit + '</span></div>').join('') + '</div>' +
    (mine == null ? '<p class="text-[11px] text-warm-400 mt-2 text-center">Henüz bu oyunda skorun yok. Bir tur oyna, sıralamaya gir!</p>' : '');
}

// ---- Duels
function duelInviteHtml(d) {
  const u = userById(d.opp), g = (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).find(x => x.id === d.game) || {};
  const m = gameMetric(d.game);
  return '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-fuchsia-500/40">' + avatarImgHtml(userAvatarCfg(u), 'w-10 h-10 rounded-xl') +
    '<div class="flex-1 min-w-0"><div class="text-xs font-extrabold text-white truncate">' + u.name + ' seni ' + (g.icon || '') + ' ' + (g.name || d.game) + ' düellosuna çağırdı</div>' +
    '<div class="text-[10px] text-warm-400">Onun skoru: <b class="text-fuchsia-200">' + d.theirs + ' ' + m.unit + '</b>. Geçebilir misin?</div></div>' +
    '<button type="button" onclick="acceptDuel(\'' + d.id + '\')" class="px-2.5 py-1.5 rounded-lg bg-fuchsia-600 text-white text-[11px] font-extrabold shrink-0">🎟️ Oyna</button></div>';
}

function startDuelPick(gameId, oppId) {
  const games = (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).filter(g => g.id !== 'wordle');
  const friends = onlineState.friends.map(userById).filter(Boolean);
  const body = appSheet('sheetDuelPick', '⚔️ Düello Kur');
  window.__duelDraft = { game: gameId || games[0].id, opp: oppId || friends[0].id };
  const render = () => {
    const dd = window.__duelDraft;
    body.innerHTML = '<div class="text-[11px] font-bold text-warm-400 mb-1">Oyun</div><div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5 mb-3">' + games.map(g =>
      '<button type="button" onclick="window.__duelDraft.game=\'' + g.id + '\'; window.__duelRender()" class="rounded-xl p-2 flex flex-col items-center gap-0.5 border ' + (dd.game === g.id ? 'border-fuchsia-400 bg-fuchsia-950/40' : 'border-warm-800 bg-warm-950/70') + '"><span class="text-xl">' + g.icon + '</span><span class="text-[9px] font-bold text-warm-200 truncate max-w-full">' + g.name + '</span></button>').join('') + '</div>' +
      '<div class="text-[11px] font-bold text-warm-400 mb-1">Rakip</div><div class="flex gap-1.5 overflow-x-auto pb-1 mb-3">' + friends.map(u =>
      '<button type="button" onclick="window.__duelDraft.opp=\'' + u.id + '\'; window.__duelRender()" class="shrink-0 w-20 rounded-xl p-2 flex flex-col items-center gap-1 border ' + (dd.opp === u.id ? 'border-fuchsia-400 bg-fuchsia-950/40' : 'border-warm-800 bg-warm-950/70') + '">' + avatarImgHtml(userAvatarCfg(u), 'w-10 h-10 rounded-lg') + '<span class="text-[10px] font-bold text-warm-100 truncate max-w-full">' + u.name + '</span></button>').join('') + '</div>' +
      '<button type="button" onclick="closeAppSheet(\'sheetDuelPick\'); openDuel(window.__duelDraft.game, window.__duelDraft.opp)" class="' + UI_BTN + ' w-full bg-fuchsia-600 hover:bg-fuchsia-500 text-white">Devam ▶</button>';
  };
  window.__duelRender = render;
  render();
}

function openDuel(game, opp, theirs, inviteId) {
  if (document.getElementById('onlineHub') == null || document.getElementById('onlineHub').classList.contains('hidden')) openOnlineHub('arena');
  onlineTab = 'arena';
  onlineSub = { kind: 'duel', game, opp, theirs, inviteId };
  renderOnlineHub();
}

function acceptDuel(id) {
  const d = onlineState.incomingDuels.find(x => x.id === id);
  if (d) openDuel(d.game, d.opp, d.theirs, d.id);
}

function onlineDuelHtml(sub) {
  const u = userById(sub.opp), g = (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).find(x => x.id === sub.game) || {};
  const m = gameMetric(sub.game);
  const has = typeof ticketCount === 'function' ? ticketCount() > 0 : true;
  return '<button type="button" onclick="onlineSub=null; renderOnlineHub()" class="text-[11px] font-bold text-warm-400 mb-2">◀ Arena</button>' +
    '<div class="rounded-3xl border border-fuchsia-500/40 bg-gradient-to-b from-fuchsia-950/50 to-warm-900 p-4 text-center">' +
      '<div class="text-4xl mb-1">' + (g.icon || '🎮') + '</div><div class="text-base font-extrabold text-white">' + (g.name || '') + ' Düellosu</div>' +
      '<div class="flex items-center justify-center gap-4 my-4">' +
        '<div class="flex flex-col items-center gap-1">' + avatarImgHtml(myAvatarCfg(), 'w-20 h-20 rounded-2xl ' + frameCls(onlineState.frame)) + '<span class="text-xs font-extrabold text-white">' + escapeHtml(myProfile().name) + '</span><span class="text-[10px] text-warm-400">Rekor: ' + (myBest(sub.game) != null ? myBest(sub.game) : '—') + '</span></div>' +
        '<div class="font-pixel text-lg text-fuchsia-300">VS</div>' +
        '<div class="flex flex-col items-center gap-1">' + avatarImgHtml(userAvatarCfg(u), 'w-20 h-20 rounded-2xl') + '<span class="text-xs font-extrabold text-white">' + u.name + '</span><span class="text-[10px] text-warm-400">' + (sub.theirs != null ? 'Skoru: <b class="text-fuchsia-200">' + sub.theirs + ' ' + m.unit + '</b>' : 'Skor gizli 🤫') + '</span></div>' +
      '</div>' +
      '<p class="text-[11px] text-warm-300 mb-3">' + (m.better === 'low' ? 'Daha düşük ' + m.unit + ' kazanır.' : 'Daha yüksek puan kazanır.') + ' Bir tur oynarsın, tur bitince sonuç çıkar.' + (sub.theirs == null ? ' ' + u.name + ' de turunu oynayınca sonuç kesinleşir.' : '') + '</p>' +
      (has ? '<button type="button" onclick="playDuel()" class="' + UI_BTN + ' w-full bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-sm">' + (typeof ticketsUnlimited === 'function' && ticketsUnlimited() ? '▶ Oyna' : '🎟️ 1 Biletle Oyna') + '</button>'
        : '<div class="text-[11px] text-amber-200 mb-2">Biletin yok. Bir odak seansı bitir, düelloya dön!</div><button type="button" onclick="closeOnlineHub(); requestStartMenu();" class="' + UI_BTN_PRIMARY + ' w-full">▶ Seans Başlat</button>') +
    '</div>';
}

function playDuel() {
  const sub = onlineSub;
  if (!sub || sub.kind !== 'duel') return;
  if (typeof ticketSpend === 'function' && !ticketSpend()) { renderOnlineHub(); return; }
  const hub = document.getElementById('onlineHub');
  if (hub) hub.classList.add('hidden');
  window.__activeDuel = { ...sub };
  window.openBreakGame(sub.game, { prepaid: true, duel: window.__activeDuel });
}

// From js/play_tickets.js when the duel round ends.
function onlineDuelRoundEnded(round, extra) {
  const duel = round.duel;
  if (!duel) return;
  const m = gameMetric(duel.game);
  let mine = extra.score != null ? extra.score : extra.seconds != null ? extra.seconds : extra.moves != null ? extra.moves : (round.result === 'win' ? 1 : 0);
  if (round.result === 'lose' && m.better === 'low' && extra.score == null) mine = 9999;
  const u = userById(duel.opp);
  const theirs = duel.theirs != null ? duel.theirs : u.best[duel.game];
  let result = 'draw';
  if (mine !== theirs) result = (m.better === 'high' ? mine > theirs : mine < theirs) ? 'win' : 'lose';
  onlineState.duels.unshift({ id: 'd' + Date.now(), game: duel.game, opp: duel.opp, mine: mine === 9999 ? '—' : mine, theirs, result, at: Date.now() });
  onlineState.duels = onlineState.duels.slice(0, 30);
  if (duel.inviteId) onlineState.incomingDuels = onlineState.incomingDuels.filter(d => d.id !== duel.inviteId);
  saveOnline();
  window.__activeDuel = null;
  setTimeout(() => showDuelResult(result, mine === 9999 ? '—' : mine, theirs, u, m), 1400);
}

function showDuelResult(result, mine, theirs, u, m) {
  const area = document.getElementById('breakGameArea');
  if (!area) return;
  const card = document.createElement('div');
  card.id = 'ticketRoundCard';
  card.className = 'absolute inset-0 z-30 bg-warm-950/85 backdrop-blur-sm flex items-center justify-center p-4';
  card.innerHTML = '<div class="w-full max-w-xs rounded-3xl bg-warm-900 border border-fuchsia-500/50 p-4 text-center flex flex-col gap-2 shadow-2xl">' +
    '<div class="text-4xl">' + (result === 'win' ? '🏆' : result === 'lose' ? '😤' : '🤝') + '</div>' +
    '<div class="text-lg font-extrabold ' + (result === 'win' ? 'text-sage-300' : result === 'lose' ? 'text-rose-300' : 'text-warm-100') + '">' + (result === 'win' ? 'Düelloyu kazandın!' : result === 'lose' ? u.name + ' kazandı' : 'Berabere!') + '</div>' +
    '<div class="flex items-center justify-center gap-3 text-sm"><span class="font-extrabold text-white">Sen: ' + mine + '</span><span class="text-warm-500">vs</span><span class="font-extrabold text-fuchsia-200">' + u.name + ': ' + theirs + '</span></div>' +
    '<div class="text-[10px] text-warm-400">' + m.unit + '</div>' +
    '<button type="button" onclick="closeBreakGame(); openOnlineHub(\'arena\')" class="' + UI_BTN + ' bg-fuchsia-600 text-white">⚔️ Arenaya Dön</button>' +
    '<button type="button" onclick="closeBreakGame(); closeOnlineHub(); requestStartMenu();" class="' + UI_BTN_PRIMARY + '">📚 Çalışmaya Dön</button></div>';
  area.appendChild(card);
}

// ---------------------------------------------------------------- PROFILE / AVATAR PICKER
const PRESET_AVATAR_SEEDS = ['p-lofi', 'p-kitap', 'p-gece', 'p-kahve', 'p-yildiz', 'p-bahar', 'p-deniz', 'p-orman', 'p-sakura', 'p-robot', 'p-kedi', 'p-kar'];

function onlineProfileHtml() {
  const p = myProfile(), st = myStats();
  const usingRoom = !p.avatar;
  const roomCfg = typeof avatarConfig !== 'undefined' ? avatarConfig : null;
  const ex = typeof examPrimary === 'function' ? examPrimary() : null;
  const statuses = ['Benimle ders çalış! 📚', 'YKS 2027 🎯', 'Final haftası 😵', 'Sessiz modda çalışıyorum 🤫', 'Kahve + Pomodoro ☕', 'Bugün hedef 6 saat 💪'];
  return '<div class="grid md:grid-cols-[260px,1fr] gap-3">' +
    '<div class="rounded-2xl bg-warm-900 border border-warm-700 p-3 flex flex-col items-center gap-2 text-center">' +
      avatarImgHtml(myAvatarCfg(), 'w-32 h-32 rounded-3xl ' + frameCls(onlineState.frame)) +
      '<div class="text-base font-extrabold text-white">' + escapeHtml(p.name) + '</div><div class="text-[10px] font-mono text-warm-400">' + p.code + '</div>' +
      (ex ? '<span class="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-200">🎯 ' + escapeHtml(ex.name) + ' adayı</span>' : '') +
      '<div class="grid grid-cols-3 gap-1 w-full text-[10px]"><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + fmtMinutes(st.weekMin) + '</b>hafta</div><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + st.streak + '</b>gün seri</div><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + onlineState.friends.length + '</b>arkadaş</div></div>' +
    '</div>' +
    '<div class="flex flex-col gap-3">' +
      '<div class="' + UI_CARD + '"><div class="text-xs font-extrabold text-white mb-2">🧑‍🎨 Avatarını seç</div>' +
        '<div class="grid grid-cols-4 sm:grid-cols-6 gap-1.5">' +
          '<button type="button" onclick="pickOnlineAvatar(null)" class="relative rounded-xl p-1 border-2 ' + (usingRoom ? 'border-terracotta-400 bg-terracotta-950/40' : 'border-warm-800 bg-warm-900') + '">' + avatarImgHtml(roomCfg, 'w-full aspect-square rounded-lg') + '<span class="block text-[9px] font-bold text-warm-200 mt-0.5">Odadaki</span></button>' +
          PRESET_AVATAR_SEEDS.map(s => {
            const cfg = randomAvatarCfg(s);
            const sel = p.avatar && p.avatar.__seed === s;
            return '<button type="button" onclick="pickOnlineAvatar(\'' + s + '\')" class="rounded-xl p-1 border-2 ' + (sel ? 'border-terracotta-400 bg-terracotta-950/40' : 'border-warm-800 bg-warm-900 hover:border-warm-600') + '">' + avatarImgHtml(cfg, 'w-full aspect-square rounded-lg') + '</button>';
          }).join('') +
          '<button type="button" onclick="pickOnlineAvatar(\'rnd' + Date.now() + '\')" class="rounded-xl p-1 border-2 border-dashed border-warm-700 bg-warm-900 flex flex-col items-center justify-center text-xl">🎲<span class="text-[9px] font-bold text-warm-300">Rastgele</span></button>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-1.5 mt-2">' +
          '<button type="button" onclick="editAvatarFromOnline()" class="' + UI_BTN_ACCENT + '">✏️ Avatar Stüdyosu</button>' +
          (p.avatar ? '<button type="button" onclick="applyOnlineAvatarToRoom()" class="' + UI_BTN_GHOST + '">🛋️ Odama da uygula</button>' : '<div class="text-[10px] text-warm-500 self-center">Odadaki avatarın çevrimiçinde de görünüyor.</div>') +
        '</div></div>' +
      '<div id="onlineFramesCard" class="' + UI_CARD + '"><div class="flex items-center justify-between mb-2"><span class="text-xs font-extrabold text-white">🖼️ Çerçeve</span><span class="text-[10px] text-warm-400">' + AVATAR_FRAMES.filter(f => frameUnlocked(f, st)).length + ' / ' + AVATAR_FRAMES.length + ' açık</span></div>' +
        '<div class="grid grid-cols-4 sm:grid-cols-6 gap-2">' + AVATAR_FRAMES.map(f => {
        const ok = frameUnlocked(f, st);
        const sel = onlineState.frame === f.id;
        return '<button type="button" ' + (ok ? 'onclick="onlineState.frame=\'' + f.id + '\'; saveOnline(); renderOnlineHub()"' : 'disabled') + ' class="frame-pick ' + (sel ? 'is-sel ' : '') + (ok ? '' : 'is-locked') + '" title="' + (f.label || f.name) + '">' +
          '<span class="relative block">' + avatarImgHtml(myAvatarCfg(), 'w-12 h-12 rounded-xl ' + f.cls) + (ok ? '' : '<span class="absolute inset-0 flex items-center justify-center text-base">🔒</span>') + '</span>' +
          '<span class="text-[9px] font-bold leading-tight text-center ' + (ok ? 'text-warm-200' : 'text-warm-500') + '">' + (ok ? f.name : f.label) + '</span></button>';
      }).join('') + '</div></div>' +
      '<form onsubmit="saveOnlineProfile(event)" class="' + UI_CARD + ' flex flex-col gap-2"><div class="text-xs font-extrabold text-white">👤 Profil</div>' +
        '<label class="text-[10px] font-bold text-warm-400">Kullanıcı adı<input id="opName" minlength="3" maxlength="16" required value="' + escapeHtml(p.name) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
        '<label class="text-[10px] font-bold text-warm-400">Durum mesajı<input id="opStatus" maxlength="40" list="opStatusList" value="' + escapeHtml(p.status) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
        '<datalist id="opStatusList">' + statuses.map(s => '<option value="' + escapeHtml(s) + '">').join('') + '</datalist>' +
        '<label class="text-[10px] font-bold text-warm-400">Çalışma süremi kimler görsün?<select id="opPrivacy" class="' + UI_INPUT + ' mt-0.5">' +
          [['all', '🌍 Herkes (genel sıralamada görünürüm)'], ['friends', '👥 Sadece arkadaşlarım'], ['none', '🙈 Kimse (sıralamaya girmem)']].map(([v, l]) => '<option value="' + v + '"' + (p.privacy === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
        '<button class="' + UI_BTN_PRIMARY + '">💾 Kaydet</button></form>' +
    '</div></div>';
}

function pickOnlineAvatar(seed) {
  const p = myProfile();
  if (!seed) p.avatar = null;
  else p.avatar = Object.assign(randomAvatarCfg(seed), { __seed: seed });
  saveOnline();
  renderOnlineHub();
}

function applyOnlineAvatarToRoom() {
  const p = myProfile();
  if (!p.avatar || typeof avatarConfig === 'undefined') return;
  const cfg = { ...p.avatar };
  delete cfg.__seed;
  Object.assign(avatarConfig, cfg);
  if (typeof saveStateToStorage === 'function') saveStateToStorage();
  if (typeof rebuildAllAvatarAssets === 'function') rebuildAllAvatarAssets();
  p.avatar = null;
  saveOnline();
  renderOnlineHub();
  appToast('🛋️ Avatar odana uygulandı');
}

function editAvatarFromOnline() {
  const p = myProfile();
  if (p.avatar) applyOnlineAvatarToRoom();
  const m = document.getElementById('modalAvatar');
  if (m) m.style.zIndex = '75';
  openModal('avatar');
}

// Re-render the hub after the avatar studio closes.
function watchAvatarStudio() {
  const m = document.getElementById('modalAvatar');
  if (!m || !window.MutationObserver) return;
  new MutationObserver(() => {
    if (m.classList.contains('hidden')) { m.style.zIndex = ''; avatarPortraitCache.clear(); renderOnlineHub(); }
  }).observe(m, { attributes: true, attributeFilter: ['class'] });
}

function saveOnlineProfile(ev) {
  ev.preventDefault();
  const p = myProfile();
  p.name = document.getElementById('opName').value.trim().slice(0, 16) || p.name;
  p.status = document.getElementById('opStatus').value.trim().slice(0, 40);
  p.privacy = document.getElementById('opPrivacy').value;
  saveOnline();
  renderOnlineHub();
  appToast('✅ Profil kaydedildi');
}

// ---------------------------------------------------------------- TICKER
function tickOnline() {
  const hub = document.getElementById('onlineHub');
  if (!hub || hub.classList.contains('hidden')) return;
  const now = Date.now();
  hub.querySelectorAll('[data-fr-timer]').forEach(el => { el.textContent = mmss((Number(el.dataset.frTimer) - now) / 1000); });
  hub.querySelectorAll('[data-room-timer]').forEach(el => {
    const room = roomByCode(el.dataset.roomTimer);
    el.textContent = mmss(roomTimer(room).left);
  });
  ONLINE_USERS.forEach(u => { if (u.studying && u.phaseEnd < now) { u.onBreak = !u.onBreak; u.phaseEnd = now + (u.onBreak ? 5 : 25) * 60000; } });
}

// ---------------------------------------------------------------- ONLINE TOUR
// Çevrimiçi ekranın kendi eğitimi. İlk açılışta çevrimiçi seçilirse odanın
// turu yerine bu gösterilir; odanın turu kullanıcı odasına dönünce başlar.
const ONLINE_TOUR_KEY = 'studyWithMe_onlineTour_v1';
let onlineTourStep = -1;
function onlineTourDone() { try { return localStorage.getItem(ONLINE_TOUR_KEY) === 'done'; } catch (e) { return true; } }

const ONLINE_TOUR = [
  { tab: 'home', text: 'Çevrimiçi dünyaya hoş geldin! 🌐 Burada arkadaşlarınla <b>birlikte çalışır</b>, sıralamada yarışır, oyunlarda düello yaparsın. Seni hızlıca gezdireyim.' },
  { tab: 'rooms', target: 'rooms', text: '📚 <b>Odalar:</b> bir oda kur ya da arkadaşının <b>oda kodunu</b> girerek aynı odada çalışın. Sayaç herkes için ortak işler, mola da birlikte verilir.' },
  { tab: 'friends', target: 'friends', text: '👥 <b>Arkadaşlar:</b> arkadaş kodunu ya da davet linkini paylaş, arkadaşlarını ekle. Kimin şu an çalıştığını buradan görürsün.' },
  { tab: 'board', target: 'board', text: '🏆 <b>Sıralama:</b> haftalık ve aylık çalışma süreleri yarışır. Süreni kimlerin göreceğini profilden seçebilirsin.' },
  { tab: 'arena', target: 'arena', text: '🎮 <b>Arena:</b> arkadaşına bir oyunda düello at, yüksek skor kazanır. Oyunlar bilet 🎟️ harcar, biletler çalışarak kazanılır.' },
  { tab: 'profile', target: 'profile', text: '🧑‍🎨 <b>Profil:</b> avatarını ve <b>çerçeveni</b> seç. Seri yaptıkça ve çalıştıkça yeni çerçeveler açılır 🖼️' },
  { tab: 'home', target: 'back', text: 'Kendi odana dönmek için sol üstteki <b>🏠</b> tuşuna bas. Tekrar gelmek istediğinde odandaki <b>Çevrimiçi</b> tuşu seni bekliyor! (Şimdilik önizleme: diğer kullanıcılar örnek.)', last: true }
];

function onlineTourTargetEl(key) {
  const hub = document.getElementById('onlineHub');
  if (!hub || !key) return null;
  const sel = key === 'back' ? 'header button[onclick^="closeOnlineHub"]' : 'button[onclick="onlineGo(\'' + key + '\')"]';
  return [...hub.querySelectorAll(sel)].find(b => b.offsetParent !== null) || null;
}

function onlineTourMaybeStart() {
  if (onlineTourDone() || onlineTourStep >= 0) return;
  onlineTourStep = 0;
}

function onlineTourRender() {
  let el = document.getElementById('onlineTourCard');
  const hubOpen = (() => { const h = document.getElementById('onlineHub'); return h && !h.classList.contains('hidden'); })();
  document.querySelectorAll('#onlineHub .coach-target').forEach(n => n.classList.remove('coach-target'));
  if (!hubOpen || onlineTourStep < 0 || onlineTourDone()) { if (el) el.remove(); return; }
  const step = ONLINE_TOUR[onlineTourStep];
  if (!el) { el = document.createElement('div'); el.id = 'onlineTourCard'; document.body.appendChild(el); }
  const portrait = typeof avatarPortraitUrl === 'function' ? avatarPortraitUrl(myAvatarCfg()) : '';
  el.className = 'coach-card coach-in';
  el.style.zIndex = '75';
  el.innerHTML =
    '<div class="coach-face">' + (portrait ? '<img src="' + portrait + '" alt="" class="pixelated" />' : '🙂') + '</div>' +
    '<div class="coach-body">' +
      '<div class="coach-name">Çevrimiçi turu • ' + (onlineTourStep + 1) + ' / ' + ONLINE_TOUR.length + '</div>' +
      '<div class="coach-text">' + step.text + '</div>' +
      '<div class="coach-btns">' +
        (onlineTourStep > 0 ? '<button type="button" data-ot="prev" class="coach-btn">◀ Geri</button>' : '') +
        '<button type="button" data-ot="next" class="coach-btn-primary">' + (step.last ? 'Anladım! 🎉' : 'İleri ▶') + '</button>' +
        '<button type="button" data-ot="skip" class="coach-skip">Turu atla</button>' +
      '</div>' +
    '</div>';
  el.querySelectorAll('[data-ot]').forEach(b => { b.onclick = () => onlineTourAct(b.dataset.ot); });
  const t = onlineTourTargetEl(step.target);
  if (t) t.classList.add('coach-target');
  if (step.tab === 'profile') setTimeout(() => { const fc = document.getElementById('onlineFramesCard'); if (fc) fc.scrollIntoView({ block: 'start' }); }, 60);
  if (typeof placeCoachCard === 'function') placeCoachCard(el, t ? [t.getBoundingClientRect()] : []);
}

function onlineTourAct(a) {
  if (a === 'skip' || (a === 'next' && ONLINE_TOUR[onlineTourStep].last)) {
    try { localStorage.setItem(ONLINE_TOUR_KEY, 'done'); } catch (e) {}
    onlineTourStep = -1;
    onlineTourRender();
    return;
  }
  onlineTourStep = Math.max(0, Math.min(ONLINE_TOUR.length - 1, onlineTourStep + (a === 'prev' ? -1 : 1)));
  const tab = ONLINE_TOUR[onlineTourStep].tab;
  if (tab !== onlineTab || onlineSub) onlineGo(tab); else onlineTourRender();
}

(function hookOnlineTour() {
  const rawRender = renderOnlineHub;
  renderOnlineHub = function () {
    const r = rawRender.apply(this, arguments);
    onlineTourMaybeStart();
    onlineTourRender();
    return r;
  };
  const rawClose = closeOnlineHub;
  closeOnlineHub = function () {
    const r = rawClose.apply(this, arguments);
    onlineTourRender();
    return r;
  };
})();
