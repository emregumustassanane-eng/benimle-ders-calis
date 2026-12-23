// =========================================================================
// ÇEVRİMİÇİ + AÇILIŞ MENÜSÜ
// Gerçek kullanıcılar: her şey server/server.js'ten tek bir WebSocket ile gelir.
// Sunucu durumu `net.S` içindedir (kişiler, odalar, arkadaşlar, davetler); bu
// dosya onu çizer. Ekranda uydurma kullanıcı yoktur: bağlantı yoksa liste boştur.
//
//  - Ana: çevrimiçi herkesin listesi, rastgele eşleşme, birlikte çalışma daveti.
//  - Odalar: oda kodu / davet linki, herkese açık kütüphaneler, ortak sayaç,
//    birlikte bitirince +1 bilet. Kişisel sayaç odanın sayacını izler.
//  - Arkadaşlar: arkadaş kodu, istekler, dürtme.
//  - Sıralama: günlük / haftalık / aylık, arkadaşlar / genel / sınav grubu.
//  - Profil: avatar, çerçeve, kullanıcı adı, durum, gizlilik, hesabı silme.
// Serbest metin sohbeti yoktur; durum hazır listeden seçilir.
// =========================================================================
const ONLINE_KEY = 'studyWithMe_online_v1';
const SITE_URL = 'https://benimle-ders-calis.vercel.app/';
const ONLINE_WS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port
  ? 'ws://127.0.0.1:8830/ws' : 'wss://www.mindcorplab.com/dersarkadasi/ws';
const ONLINE_STATUSES = ['Benimle ders çalış! 📚', 'YKS 2027 🎯', 'Final haftası 😵', 'Sessiz modda çalışıyorum 🤫', 'Kahve + Pomodoro ☕', 'Bugün hedef 6 saat 💪'];

const onlineState = {
  mode: null,            // 'offline' | 'online' | null (ask)
  remember: false,
  rememberAsked: {},     // her mod için bir kez soruldu mu (askRememberLaunch)
  accepted: false,       // ilk giriş bilgilendirmesi onaylandı mı
  id: '', key: '', code: '', // sunucudaki kimlik (cihazda saklanır)
  profile: null,
  frame: 'none'
};
try {
  const saved = JSON.parse(localStorage.getItem(ONLINE_KEY) || '{}');
  Object.keys(onlineState).forEach(k => { if (saved[k] !== undefined) onlineState[k] = saved[k]; }); // önizlemenin örnek arkadaşları taşınmaz
} catch (e) {}

function saveOnline() {
  try { localStorage.setItem(ONLINE_KEY, JSON.stringify(onlineState)); } catch (e) {}
}

// ---------------------------------------------------------------- PROFILE
function myProfile() {
  let p = onlineState.profile;
  if (!p) p = onlineState.profile = { name: tr('Çalışkan') + (100 + Math.floor(Math.random() * 899)), status: 0, avatar: null, privacy: 'friends', visible: true };
  if (typeof p.status !== 'number') p.status = Math.max(0, ONLINE_STATUSES.indexOf(p.status));
  if (p.visible === undefined) p.visible = true;
  return p;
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

function noTr(s) { return '<span data-no-i18n>' + escapeHtml(s) + '</span>'; }

// ---------------------------------------------------------------- CONNECTION
const net = { ws: null, ready: false, S: null, off: 0, tries: 0, retry: 0, lastMsg: 0, lastPing: 0, sentSt: '', sentStats: '', look: {}, board: {}, invited: {} };
function serverNow() { return Date.now() + net.off; }
function netSend(m) {
  if (!net.ready) { appToast('📡 Bağlantı yok, yeniden deneniyor'); return false; }
  net.ws.send(JSON.stringify(m));
  return true;
}
function netWanted() { return onlineState.mode === 'online' && onlineState.accepted; }

function profilePayload() {
  const p = myProfile(), ex = typeof examPrimary === 'function' ? examPrimary() : null;
  const avatar = { ...myAvatarCfg() };
  delete avatar.__seed;
  return { name: p.name, status: p.status, avatar, frame: onlineState.frame, exam: ex ? ex.type : '', privacy: p.privacy, visible: p.visible };
}
// Sıralamaya yalnız sayaçla çalışılan süre gider (elle eklenen kayıtlar değil).
function statsPayload() {
  const days = {}, from = Date.now() - 31 * 86400000;
  sessionLog.forEach(e => { if (e.src === 'timer' && e.start > from) { const d = dayISO(e.start); days[d] = (days[d] || 0) + e.minutes; } });
  return { days, streak: myStats().streak };
}

function netConnect() {
  if (!netWanted() || (net.ws && net.ws.readyState < 2)) return;
  let ws;
  try { ws = new WebSocket(ONLINE_WS); } catch (e) { return; }
  net.ws = ws;
  net.lastMsg = Date.now();
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', id: onlineState.id, key: onlineState.key, profile: profilePayload(), stats: statsPayload() })); };
  ws.onmessage = ev => {
    if (net.ws !== ws) return;
    net.lastMsg = Date.now();
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (NET_ON[m.t]) NET_ON[m.t](m);
  };
  ws.onclose = () => {
    if (net.ws !== ws) return;
    net.ws = null; net.ready = false; net.S = null; net.board = {}; net.look = {};
    net.retry = Date.now() + Math.min(30000, 1000 * Math.pow(2, net.tries++)) * (0.7 + Math.random() * 0.6);
    onlineRefresh();
  };
}
function netClose() {
  const ws = net.ws;
  net.ws = null; net.ready = false; net.S = null; net.tries = 0; net.retry = 0; net.invited = {};
  if (ws) ws.close();
  renderInvitePopup();
  renderRoomBadge();
}

const NET_ERR = {
  badname: 'Bu ad kullanılamıyor, başka bir ad seç', nouser: 'Bu kişi bulunamadı', away: 'Bu kişi şu an uygulamada değil', already: 'Zaten davet ettin, yanıt bekleniyor',
  slow: 'Çok hızlı gidiyorsun, birazdan tekrar dene', expired: 'Davetin süresi dolmuş', full: 'Oda dolu', noroom: 'Böyle bir oda yok', friends: 'Zaten arkadaşsınız'
};
const NET_ON = {
  hi(m) {
    net.ready = true; net.tries = 0; net.sentSt = ''; net.sentStats = '';
    net.off = m.now - Date.now();
    onlineState.id = m.id; onlineState.code = '#' + m.code;
    if (m.key) onlineState.key = m.key;
    myProfile().name = m.name;
    saveOnline();
    if (onlineSub && onlineSub.kind === 'room') netSend({ t: 'look', code: onlineSub.code });
    if (roomSess) netSend({ t: 'join', code: roomSess.code });   // kopup dönünce aynı odaya
    else onlineRefresh();
  },
  me(m) { myProfile().name = m.name; saveOnline(); renderOnlineHub(); },
  state(m) { net.off = m.now - Date.now(); net.S = m; renderInvitePopup(); renderRoomBadge(); onlineRefresh(); },
  look(m) { net.look[m.code] = m.room || 'none'; onlineRefresh(); },
  inroom(m) { if (!(roomSess && roomSess.code === m.code)) enterRoom(); },
  created(m) { onlineOpenRoom(m.code); appToast('🛋️ Oda kuruldu! Kodu: <b data-no-i18n>' + m.code + '</b>'); },
  matched(m) { net.invited = {}; closeAppSheet('sheetPerson'); enterRoom(); appToast('🤝 ' + noTr(m.name) + ' <span>ile birlikte çalışıyorsun</span>', 4000); },
  accepted(m) { net.invited = {}; appToast('🤝 ' + noTr(m.name) + ' <span>odana geldi</span>'); },
  invited(m) { net.invited[m.id] = Date.now() + 60000; onlineRefresh(); appToast('📨 ' + noTr(m.name) + ' <span>davet edildi</span>'); },
  declined(m) { delete net.invited[m.id]; onlineRefresh(); appToast(noTr(m.name) + ' <span>şu an katılamıyor</span>'); },
  noanswer(m) { delete net.invited[m.id]; onlineRefresh(); appToast(noTr(m.name) + ' <span>yanıt vermedi</span>'); },
  joined(m) { appToast('👋 ' + noTr(m.name) + ' <span>odaya katıldı</span>'); },
  left(m) { appToast(noTr(m.name) + ' <span>odadan ayrıldı</span>'); },
  kicked() { roomSess = null; onlineSub = null; renderRoomBadge(); renderOnlineHub(); appToast('Odadan çıktın'); },
  react(m) { showReaction(m.e, m.name); },
  freq(m) { appToast('📨 ' + noTr(m.name) + ' <span>arkadaş olmak istiyor</span>'); },
  fok(m) { appToast('🤝 ' + noTr(m.name) + ' <span>artık arkadaşın</span>'); },
  reqsent(m) { onlineFriendPrefill = ''; appToast('📨 ' + noTr(m.name) + ' <span>için istek gönderildi</span>'); },
  nudge(m) { appToast('👋 ' + noTr(m.name) + ' <span>seni dürttü: hadi bir seans yapalım!</span>', 4000); },
  reported() { appToast('Bildirimin alındı, bu kişiyi artık görmeyeceksin'); },
  board(m) { net.board[m.period + '|' + m.scope] = { at: Date.now(), ...m }; onlineRefresh(); },
  erased() { onlineForget(); appToast('Çevrimiçi hesabın silindi'); },
  err(m) {
    if (m.code === 'noroom' && roomSess) { roomSess = null; renderRoomBadge(); }
    appToast(NET_ERR[m.code] || 'Bir sorun oldu, tekrar dene');
  }
};

function onlineForget() {
  netClose();
  Object.assign(onlineState, { id: '', key: '', code: '', accepted: false, mode: 'offline', profile: null });
  roomSess = null; onlineSub = null;
  saveOnline();
  closeOnlineHub();
  if (typeof updateOnlineModeBtn === 'function') updateOnlineModeBtn();
}

// Saniyede bir: bağlantıyı ayakta tut, durumumu bildir, oda sayacını izle.
function netTick() {
  if (netWanted()) {
    const now = Date.now();
    if (!net.ws && now >= net.retry) netConnect();
    if (net.ready) {
      if (now - net.lastPing > 25000) { net.lastPing = now; net.ws.send('{"t":"ping"}'); }
      const T = timerState, left = T.running ? T.remainingSec : 0;
      const key = (left ? T.phase + Math.round((now / 1000 + left) / 6) : 'idle') + (typeof lastSubjectUsed !== 'undefined' ? lastSubjectUsed : '');
      const stats = JSON.stringify(statsPayload());
      if (key !== net.sentSt || stats !== net.sentStats) {
        const m = { t: 'st', phase: T.phase, left, subject: typeof lastSubjectUsed !== 'undefined' ? lastSubjectUsed : '' };
        if (stats !== net.sentStats) m.stats = JSON.parse(stats);
        net.sentSt = key; net.sentStats = stats;
        net.ws.send(JSON.stringify(m));
      }
    }
    if (net.ws && now - net.lastMsg > 60000) { const ws = net.ws; ws.onclose(); ws.close(); net.retry = 0; }   // sessizce kopmuş bağlantı
  }
  syncRoomTimer();
}
setInterval(netTick, 1000);
window.addEventListener('online', () => { net.retry = 0; net.tries = 0; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { net.retry = 0; netTick(); } });

// ---------------------------------------------------------------- INVITES
function inviteUser(id) { netSend({ t: 'invite', to: id, tech: quickStartTechId() }); }
function answerInvite(id, ok) {
  netSend({ t: 'answer', id, ok });
  if (net.S) net.S.invites = net.S.invites.filter(i => i.id !== id);
  renderInvitePopup();
}
function toggleMatch() { netSend({ t: 'match', on: !(net.S && net.S.matching), tech: quickStartTechId() }); }

let invitePopupId = '';
function renderInvitePopup() {
  const inv = net.S && net.S.invites[0];
  let el = document.getElementById('invitePopup');
  if (!inv) { if (el) el.remove(); invitePopupId = ''; return; }
  if (invitePopupId === inv.id) return;
  invitePopupId = inv.id;
  if (!el) { el = document.createElement('div'); el.id = 'invitePopup'; document.body.appendChild(el); }
  el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(12px + env(safe-area-inset-top,0px));z-index:110;width:min(94vw,380px)';
  const tech = roomTech(inv);
  el.innerHTML = '<div class="rounded-2xl bg-warm-900 border border-sage-500/40 shadow-2xl p-3 flex flex-col gap-2">' +
    '<div class="flex items-center gap-2.5">' + avatarImgHtml(inv.from.avatar, 'w-12 h-12 rounded-xl ' + frameCls(inv.from.frame)) +
      '<div class="flex-1 min-w-0"><div class="text-sm font-extrabold text-white truncate">' + noTr(inv.from.name) + '</div>' +
      '<div class="text-[11px] text-warm-300">seninle birlikte çalışmak istiyor</div>' +
      '<div class="text-[10px] text-warm-400"><span data-no-i18n>' + tech.icon + ' ' + tech.workMin + ' / ' + tech.breakMin + '</span></div></div></div>' +
    '<div class="grid grid-cols-2 gap-1.5"><button type="button" onclick="answerInvite(\'' + inv.id + '\', false)" class="' + UI_BTN_GHOST + '">Şimdi değil</button>' +
      '<button type="button" onclick="answerInvite(\'' + inv.id + '\', true)" class="' + UI_BTN_PRIMARY + '">Birlikte çalış</button></div></div>';
  if (typeof playSoftChime === 'function') playSoftChime(659.25, 0.15);
}

// ---------------------------------------------------------------- ROOMS
function roomTech(room) {
  return (typeof STUDY_TECHNIQUES !== 'undefined' && STUDY_TECHNIQUES.find(t => t.id === room.tech)) || (typeof STUDY_TECHNIQUES !== 'undefined' ? STUDY_TECHNIQUES[0] : { name: 'Pomodoro', shortName: 'Pomodoro', workMin: 25, breakMin: 5, icon: '🍅' });
}

// Ortak sayaç: sunucunun verdiği başlangıç anından (anchor) hesaplanır, bu
// yüzden odadaki herkeste aynı saniyeyi gösterir. idx çiftse odak, tekse mola.
function roomTimer(room) {
  const t = roomTech(room), w = t.workMin * 60, cycle = w + t.breakMin * 60;
  const pos = Math.max(0, (serverNow() - room.anchor) / 1000), n = Math.floor(pos / cycle), p = pos - n * cycle;
  const work = p < w;
  return { work, left: Math.ceil(work ? w - p : cycle - p), tech: t, idx: n * 2 + (work ? 0 : 1) };
}

// Birlikte çalışırken kişisel sayaç odanınkini izler. ms = bu turda gerçekten
// çalışılan süre: odaya geç katılan, turun tamamını çalışmış sayılmaz.
let roomSess = null;           // { code, tech, anchor, idx, ms, last }

function joinOnlineRoom(code) {
  if (net.S && net.S.room && net.S.room.code === code) enterRoom();
  else netSend({ t: 'join', code });
}

function enterRoom() {
  const room = net.S && net.S.room;
  if (!room) return;
  if (sessionInProgress()) finishSessionNow(false);          // yarım kalan kendi seansı kayda geçer
  roomSess = { code: room.code, tech: room.tech, anchor: room.anchor, idx: null, ms: 0, last: Date.now() };
  closeOnlineHub();
  if (typeof switchMobileTab === 'function' && typeof currentMobileTab !== 'undefined' && currentMobileTab !== 'room') switchMobileTab('room');
  const t = roomTimer(room);
  selectTechnique(t.tech.id, t.work);
  if (!t.work) { setTimerPhase('break', t); startTimerIntervalOnly(); }
  renderRoomBadge();
  appToast('📚 ' + noTr(room.name));
}

function setTimerPhase(phase, t) {
  timerState.phase = phase;
  timerState.totalPhaseSec = (phase === 'work' ? t.tech.workMin : t.tech.breakMin) * 60;
  timerState.remainingSec = t.left;
  setAvatarAction(phase === 'work' ? 'auto' : 'break');
  updateTimerUI();
}

function syncRoomTimer() {
  const s = roomSess, T = timerState;
  if (!s) return;
  const now = Date.now(), dt = now - s.last;
  s.last = now;
  if (T.countdownActive) return;
  if (!T.running) { s.idx = null; return; }
  if (T.activeTechId !== roomTech(s).id) { leaveOnlineRoom(); return; }   // kullanıcı başka teknik başlattı
  if (T.phase === 'work') s.ms += Math.min(dt, (T.remainingSec + 1) * 1000);
  const r = roomTimer(s), phase = r.work ? 'work' : 'break';
  if (s.idx === null) {
    s.idx = r.idx;
    if (T.phase !== phase) {
      if (T.phase === 'work' && s.ms >= 60000) { T.remainingSec = 0; handlePhaseComplete(); return; }
      setTimerPhase(phase, r);
    }
  } else if (r.idx > s.idx) {
    const local = s.idx % 2 ? 'break' : 'work';
    if (T.phase === local) { T.remainingSec = 0; handlePhaseComplete(); }  // uygulama uyurken tur bitmiş
    s.idx = T.phase === phase ? r.idx : r.idx - 1;
    return;
  }
  if (T.phase === phase && Math.abs(T.remainingSec - r.left) >= 2) {
    T.remainingSec = r.left;
    if (typeof nativeScheduleTimerEnd === 'function') nativeScheduleTimerEnd(now + r.left * 1000, T.phase);
    updateTimerUI();
  }
}

// index.html: seans kapanırken odada gerçekten çalışılan dakika (odada değilse null).
function onlineRoomStudiedMin() {
  if (!roomSess) return null;
  const min = Math.round(roomSess.ms / 60000);
  roomSess.ms = 0;
  return min;
}

function leaveOnlineRoom() {
  roomSess = null;
  if (net.ready) netSend({ t: 'leave' });
  renderRoomBadge();
  renderOnlineHub();
}

function renderRoomBadge() {
  const el = document.getElementById('roomOnlineBadge');
  if (!el) return;
  const room = net.S && net.S.room;
  if (!room) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  const html = '<button type="button" onclick="openOnlineHub(); onlineOpenRoom(\'' + room.code + '\')" class="pointer-events-auto flex items-center gap-1.5 bg-sky-950/85 backdrop-blur-md border border-sky-500/50 rounded-xl px-2 py-1 shadow-lg text-[10px] font-bold text-sky-100">' +
    '<span class="flex -space-x-2">' + room.members.filter(u => u.id !== onlineState.id).slice(0, 3).map(u => avatarImgHtml(u.avatar, 'w-7 h-7 rounded-lg border-2 border-warm-900')).join('') + '</span>' +
    '<span>' + room.count + ' kişi birlikte</span></button>';
  if (el.__html !== html) { el.__html = html; el.innerHTML = html; }
}

function roomReact(emoji) {
  if (!(net.S && net.S.room)) { appToast('Tepki göndermek için odaya katıl'); return; }
  if (netSend({ t: 'react', e: emoji })) showReaction(emoji);
}

function showReaction(emoji, name) {
  let layer = document.getElementById('roomReactLayer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'roomReactLayer';
    layer.className = 'pointer-events-none fixed inset-0 z-[65]';
    document.body.appendChild(layer);
  }
  const s = document.createElement('span');
  s.className = 'room-react text-center';
  s.style.left = (20 + Math.random() * 60) + '%';
  s.innerHTML = emoji + (name ? '<span class="block text-[10px] font-bold text-white">' + noTr(name) + '</span>' : '');
  layer.appendChild(s);
  setTimeout(() => s.remove(), 1800);
}

// Called by js/session_flow.js when a focus session completes.
function onlineRoomBonus() {
  if (!roomSess || typeof ticketEarn !== 'function') return 0;
  return ticketEarn(1);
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
        launchCard('online', '🌐', 'Çevrimiçi', 'Şu an uygulamada olan gerçek kişilerle eşleş, aynı sayaçla birlikte çalış.',
          ['Kimler çevrimiçi, gör', 'Eşleş ve birlikte çalış', 'Oda kodu ve davet linki'], 'bg-gradient-to-br from-sky-950/60 via-warm-900 to-warm-900 border-sky-500/40 hover:border-sky-300') +
      '</div>' +
    '</div></div>';
}

function launchCard(mode, icon, title, desc, bullets, cls, extra) {
  return '<button type="button" onclick="launchChoose(\'' + mode + '\')" class="launch-card text-left rounded-2xl border p-4 flex flex-col gap-2 transition active:scale-[0.99] ' + cls + '">' +
    '<div class="flex items-center gap-2"><span class="w-12 h-12 rounded-xl bg-warm-950/70 border border-warm-700 flex items-center justify-center text-2xl">' + icon + '</span>' +
    '<span class="min-w-0"><span class="block text-base font-extrabold text-white">' + title + '</span>' + '<span class="text-[10px] text-sage-300 font-bold">Hazır</span>' + '</span></div>' +
    '<p class="text-[11px] text-warm-300 leading-snug">' + desc + '</p>' +
    '<ul class="text-[11px] text-warm-200 flex flex-col gap-0.5">' + bullets.map(b => '<li>✓ ' + b + '</li>').join('') + '</ul>' +
    (extra || '') +
  '</button>';
}

function launchChoose(mode, quick) {
  if (!quick || !onlineState.mode) onlineState.mode = mode;   // tek tuşla başlayan, seçtiği modda kalır
  saveOnline();
  const el = document.getElementById('launchMenu');
  if (el) el.classList.add('hidden');
  if (mode === 'online') openOnlineHub('home');
  else closeOnlineHub();
  if (onlineState.mode === 'offline') { roomSess = null; netClose(); }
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
let onlineSub = null;         // { kind: 'room', code }
let onlineFriendPrefill = '';
let onlineLbPeriod = 'week';
let onlineLbScope = 'friends';
let onlineTicker = null;

const ONLINE_TABS = [
  { key: 'home', icon: '🏠', label: 'Ana' },
  { key: 'rooms', icon: '📚', label: 'Odalar' },
  { key: 'friends', icon: '👥', label: 'Arkadaşlar' },
  { key: 'board', icon: '🏆', label: 'Sıralama' },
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
  net.retry = 0;
  netTick();
  renderOnlineHub();
  clearInterval(onlineTicker);
  onlineTicker = setInterval(tickOnline, 1000);
}

function closeOnlineHub() {
  const el = document.getElementById('onlineHub');
  if (el) el.classList.add('hidden');
  clearInterval(onlineTicker);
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
    (!onlineState.accepted || net.ready ? '' : '<div class="shrink-0 px-3 py-1.5 bg-amber-500/15 border-b border-warm-800 text-[11px] text-amber-200">📡 Bağlanıyor… İnternetini kontrol et; bağlanınca liste kendiliğinden gelir.</div>') +
    '<div class="flex-1 min-h-0 flex">' +
      '<nav class="hidden lg:flex w-52 shrink-0 flex-col gap-1 p-2 border-r border-warm-800 bg-warm-900/50">' + ONLINE_TABS.map(t => navBtn(t, true)).join('') +
        '<div class="mt-auto p-2 rounded-xl bg-warm-900 border border-warm-800 text-[10px] text-warm-400">Kodun: <b class="text-warm-100 font-mono">' + (onlineState.code || '…') + '</b></div></nav>' +
      '<main id="onlineContent" class="flex-1 min-w-0 overflow-y-auto"><div class="max-w-4xl mx-auto p-3 pb-24 lg:pb-6">' + onlineTabHtml() + '</div></main>' +
    '</div>' +
    '<nav class="lg:hidden shrink-0 flex bg-warm-900 border-t border-warm-800" style="padding-bottom:env(safe-area-inset-bottom,0px)">' + ONLINE_TABS.filter(t => t.key !== 'profile').map(t => navBtn(t, false)).join('') + '</nav>';
  if (typeof renderTicketPills === 'function') renderTicketPills();
}

function onlineTabHtml() {
  if (!onlineState.accepted) return onlineConsentHtml();
  if (onlineSub && onlineSub.kind === 'room') return onlineRoomHtml(onlineSub.code);
  switch (onlineTab) {
    case 'rooms': return onlineRoomsHtml();
    case 'friends': return onlineFriendsHtml();
    case 'board': return onlineBoardHtml();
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
  if (!u.online) return '<span class="text-[10px] text-warm-500">Çevrimdışı</span>';
  if (!u.studying && !u.onBreak) return '<span class="text-[10px] text-sage-300">● Çevrimiçi</span>';
  return '<span class="text-[10px] ' + (u.onBreak ? 'text-amber-300' : 'text-terracotta-300') + '"><span>' + (u.onBreak ? '☕ Molada' : '🔥 Odakta') + '</span> • <span class="font-mono" data-fr-timer="' + u.phaseEnd + '">' + mmss((u.phaseEnd - serverNow()) / 1000) + '</span></span>';
}

// Sunucudan yeni durum gelince ekranı tazele: yazı yazan ya da dokunmakta olan
// kullanıcıyı kesme, kaydırmayı koru.
let hubPointerDown = false, hubStale = false;
document.addEventListener('pointerdown', () => { hubPointerDown = true; }, true);
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { hubPointerDown = false; }, true));
function onlineRefresh() {
  const el = document.getElementById('onlineHub');
  if (!el || el.classList.contains('hidden')) return;
  const a = document.activeElement;
  if (hubPointerDown || onlineTab === 'profile' || (a && el.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.nodeName))) { hubStale = true; return; }
  const c = document.getElementById('onlineContent'), y = c ? c.scrollTop : 0;
  const keep = [...el.querySelectorAll('input[id]')].map(i => [i.id, i.value]);
  renderOnlineHub();
  keep.forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
  const c2 = document.getElementById('onlineContent');
  if (c2) c2.scrollTop = y;
}

// ---------------------------------------------------------------- FIRST ENTRY
function onlineConsentHtml() {
  const li = (i, t) => '<li class="flex gap-2"><span>' + i + '</span><span>' + t + '</span></li>';
  return '<form onsubmit="acceptOnline(event)" class="max-w-xl mx-auto rounded-2xl bg-warm-900 border border-warm-700 p-4 flex flex-col gap-3">' +
    '<div class="text-lg font-extrabold text-white">🌐 Çevrimiçine geçmeden önce</div>' +
    '<ul class="text-xs text-warm-200 flex flex-col gap-1.5">' +
      li('👀', 'Çevrimiçi olan herkes takma adını, avatarını, durumunu, sınav grubunu ve o an çalışıp çalışmadığını görür.') +
      li('⏱️', 'Çalışma sürelerin sıralama için sunucumuza gönderilir. Kimlerin göreceğini profilinden seçersin.') +
      li('🤫', 'Yazışma yok, yalnızca emoji tepkileri var. Rahatsız eden birini engelleyebilir ya da bildirebilirsin.') +
      li('🪪', 'Gerçek adını, okulunu ya da telefonunu yazma. 18 yaşından küçüksen önce ailene danış.') +
      li('🗑️', 'Çevrimiçi hesabını profilinden istediğin an silebilirsin.') + '</ul>' +
    '<label class="text-[10px] font-bold text-warm-400">Takma adın<input id="ocName" minlength="3" maxlength="16" required autocomplete="off" value="' + escapeHtml(myProfile().name) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
    '<button class="' + UI_BTN_PRIMARY + '">Kabul et ve katıl</button>' +
    '<a href="' + SITE_URL + 'privacy" target="_blank" rel="noopener" class="text-center text-[11px] text-warm-400 underline">Gizlilik politikası</a></form>';
}

function acceptOnline(ev) {
  ev.preventDefault();
  myProfile().name = document.getElementById('ocName').value.trim();
  onlineState.accepted = true;
  saveOnline();
  netTick();
  renderOnlineHub();
}

// ---------------------------------------------------------------- HOME
function onlineHomeHtml() {
  const p = myProfile(), st = myStats(), S = net.S;
  const matching = S && S.matching;
  return '<div class="rounded-2xl bg-gradient-to-br from-warm-900 via-warm-900 to-sky-950/40 border border-warm-700 p-3 flex items-center gap-3">' +
      avatarImgHtml(myAvatarCfg(), 'w-16 h-16 rounded-2xl ' + frameCls(onlineState.frame)) +
      '<div class="flex-1 min-w-0"><div class="text-base font-extrabold text-white truncate">' + noTr(p.name) + ' <span class="text-[10px] font-mono text-warm-400">' + onlineState.code + '</span></div>' +
      '<div class="text-[11px] text-warm-300 truncate">' + ONLINE_STATUSES[p.status] + '</div>' +
      '<div class="flex gap-1.5 mt-1 text-[10px]"><span class="px-1.5 py-0.5 rounded bg-warm-800">⏱️ ' + fmtMinutes(st.todayMin) + '</span><span class="px-1.5 py-0.5 rounded bg-warm-800">🔥 ' + st.streak + ' gün</span></div></div>' +
    '</div>' +
    '<div class="mt-3 rounded-2xl bg-warm-900 border border-sage-500/40 p-3 flex items-center gap-3">' +
      '<div class="text-3xl">🤝</div><div class="flex-1 min-w-0"><div class="text-sm font-extrabold text-white">' + (matching ? 'Çalışma arkadaşı aranıyor…' : 'Çalışma arkadaşı bul') + '</div>' +
      '<div class="text-[11px] text-warm-400">' + (matching ? 'Biri eşleşmeye basınca seansınız kendiliğinden başlar.' : 'Eşleşmek isteyen biriyle aynı odaya geçin, sayacınız birlikte işlesin.') + '</div></div>' +
      '<button type="button" id="matchBtn" onclick="toggleMatch()" class="' + (matching ? UI_BTN_GHOST : UI_BTN_PRIMARY) + ' shrink-0">' + (matching ? 'Vazgeç' : 'Eşleş') + '</button>' +
    '</div>' +
    '<div class="grid grid-cols-3 gap-2 mt-3">' +
      quickAction('➕', 'Oda Kur', 'onlineCreateRoom()', 'bg-terracotta-600/20 border-terracotta-500/40') +
      quickAction('🔑', 'Koda Katıl', 'onlineGo(\'rooms\')', 'bg-sky-600/15 border-sky-500/40') +
      quickAction('🔗', 'Davet Linki', 'shareMyCode()', 'bg-sage-600/15 border-sage-500/40') +
    '</div>' +
    sectionTitle('Şu an çevrimiçi (' + (S ? S.total : 0) + ')') +
    (!S ? '' : S.people.length ? '<div class="flex flex-col gap-1.5">' + S.people.map(u => personRowHtml(u)).join('') + '</div>' +
        (S.total > S.people.length ? '<div class="mt-2 text-center text-[11px] text-warm-400">+' + (S.total - S.people.length) + ' kişi daha</div>' : '')
      : '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-3 text-[11px] text-warm-300">Şu an senden başka çevrimiçi kimse yok. Davet linkini bir arkadaşına gönder ya da eşleşmeyi açık bırak.</div>') +
    (myProfile().visible ? '' : '<div class="mt-2 text-[11px] text-amber-200">Şu an listede görünmüyorsun. Profilinden açabilirsin.</div>');
}

function shareMyCode() {
  if (onlineState.code) shareLink(inviteLink('arkadas', onlineState.code), tr('Benimle ders çalış! Arkadaş kodum') + ' ' + onlineState.code);
}

function personRowHtml(u) {
  const waiting = net.invited[u.id] > Date.now();
  const here = net.S && net.S.room && net.S.room.members.some(m => m.id === u.id);
  return '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-warm-800" data-person="' + u.id + '">' +
    '<button type="button" onclick="openPerson(\'' + u.id + '\')" class="flex items-center gap-2.5 flex-1 min-w-0 text-left">' +
      '<span class="relative shrink-0">' + avatarImgHtml(u.avatar, 'w-11 h-11 rounded-xl ' + frameCls(u.frame)) + '<span class="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-warm-900 ' + (u.away ? 'bg-amber-500' : u.online ? 'bg-sage-400' : 'bg-warm-600') + '"></span></span>' +
      '<span class="flex-1 min-w-0"><span class="flex items-center gap-1.5 min-w-0"><span class="text-xs font-extrabold text-white truncate">' + noTr(u.name) + '</span>' + (u.friend ? '<span class="text-[10px]">👥</span>' : '') + (u.studying && u.subject ? subjectChipHtml(u.subject) : '') + '</span>' +
      '<span class="block truncate">' + userStateHtml(u) + '</span><span class="block text-[10px] text-warm-400 truncate">' + (ONLINE_STATUSES[u.status] || '') + '</span></span></button>' +
    (here ? '<span class="text-[10px] font-bold text-sage-300 shrink-0">Aynı odadasınız</span>'
      : u.online && !u.away ? '<button type="button" ' + (waiting ? 'disabled' : 'onclick="inviteUser(\'' + u.id + '\')"') + ' class="' + (waiting ? UI_BTN_GHOST : UI_BTN_PRIMARY) + ' shrink-0">' + (waiting ? 'Bekleniyor…' : 'Birlikte çalış') + '</button>' : '') +
  '</div>';
}

function findPerson(id) {
  const S = net.S;
  return S && [].concat(S.people, S.friends, S.incoming, S.sent, S.room ? S.room.members : []).find(u => u.id === id);
}

function openPerson(id) {
  const u = findPerson(id);
  if (!u || id === onlineState.id) return;
  const btn = (label, js, cls) => '<button type="button" onclick="closeAppSheet(\'sheetPerson\'); ' + js + '" class="' + cls + '">' + label + '</button>';
  const body = appSheet('sheetPerson', noTr(u.name));
  body.innerHTML = '<div class="flex flex-col items-center gap-2 text-center mb-3">' + avatarImgHtml(u.avatar, 'w-20 h-20 rounded-2xl ' + frameCls(u.frame)) + userStateHtml(u) +
      '<div class="text-[11px] text-warm-300">' + (ONLINE_STATUSES[u.status] || '') + '</div>' +
      (u.todayMin != null ? '<div class="text-[11px] text-warm-300">⏱️ ' + fmtMinutes(u.todayMin) + ' • 🔥 ' + u.streak + '</div>' : '') + '</div>' +
    '<div class="flex flex-col gap-1.5">' +
      (u.online && !u.away ? btn('🤝 Birlikte çalışmaya davet et', 'inviteUser(\'' + id + '\')', UI_BTN_PRIMARY) : '') +
      (u.room ? btn('📚 Bulunduğu odaya bak', 'onlineOpenRoom(\'' + u.room + '\')', UI_BTN_ACCENT) : '') +
      (u.friend ? btn('👋 Dürt', 'nudgeFriend(\'' + id + '\')', UI_BTN_GHOST) + btn('Arkadaşlıktan çıkar', 'netSend({ t: \'unfriend\', id: \'' + id + '\' })', UI_BTN_GHOST)
        : u.sent ? '<div class="text-center text-[11px] text-warm-400">⏳ Arkadaşlık isteğin onay bekliyor</div>' : btn('➕ Arkadaş ekle', 'netSend({ t: \'friend\', to: \'' + id + '\' })', UI_BTN_GHOST)) +
      btn('🚫 Engelle', 'blockUser(\'' + id + '\')', UI_BTN_GHOST) +
      '<div class="text-[11px] font-bold text-warm-400 mt-2">Bildir ve engelle</div><div class="grid grid-cols-3 gap-1.5">' +
        btn('Uygunsuz ad', 'netSend({ t: \'report\', id: \'' + id + '\', why: \'name\' })', UI_BTN_GHOST) +
        btn('Rahatsız etme', 'netSend({ t: \'report\', id: \'' + id + '\', why: \'behavior\' })', UI_BTN_GHOST) +
        btn('Diğer', 'netSend({ t: \'report\', id: \'' + id + '\', why: \'other\' })', UI_BTN_GHOST) + '</div></div>';
}

function blockUser(id) { if (netSend({ t: 'block', id })) appToast('Engellendi, artık birbirinizi görmeyeceksiniz'); }

function quickAction(icon, label, action, cls) {
  return '<button type="button" onclick="' + action.replace(/"/g, '&quot;') + '" class="rounded-xl border p-2.5 flex flex-col items-center gap-1 text-center active:scale-[0.98] transition ' + cls + '"><span class="text-xl leading-none">' + icon + '</span><span class="text-[11px] font-extrabold text-white">' + label + '</span></button>';
}

// ---------------------------------------------------------------- ROOM SCREENS
function onlineRoomsHtml() {
  const S = net.S || { rooms: [], mine: [] };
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
    (S.mine.length ? sectionTitle('Odalarım') + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + S.mine.map(roomCardHtml).join('') + '</div>' : '') +
    sectionTitle('Herkese açık kütüphaneler') + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + S.rooms.filter(r => !r.owner).map(roomCardHtml).join('') + '</div>';
}

function roomCardHtml(room) {
  const t = roomTimer(room);
  return '<button type="button" onclick="onlineOpenRoom(\'' + room.code + '\')" class="text-left rounded-2xl bg-warm-900 border border-warm-800 hover:border-terracotta-400 p-3 flex flex-col gap-2 transition">' +
    '<div class="flex items-center gap-2 min-w-0"><span class="text-2xl shrink-0">' + room.emoji + '</span><div class="min-w-0 flex-1"><div class="text-xs font-extrabold text-white truncate">' + escapeHtml(room.name) + '</div>' +
    '<div class="text-[10px] text-warm-400 truncate">' + t.tech.icon + ' <span>' + escapeHtml(t.tech.shortName) + '</span> • <span>' + (room.private ? '🔒 Özel' : '🌍 Açık') + '</span> • ' + room.code + '</div></div>' +
    '<span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold ' + (t.work ? 'bg-terracotta-500/20 text-terracotta-200' : 'bg-sage-500/20 text-sage-200') + '">' + (t.work ? '🔥 ' : '☕ ') + '<span data-room-timer="' + room.code + '">' + mmss(t.left) + '</span></span></div>' +
    '<div class="flex items-center gap-1"><div class="flex -space-x-2">' + room.faces.map(a => avatarImgHtml(a, 'w-7 h-7 rounded-lg border-2 border-warm-900')).join('') + '</div>' +
    '<span class="text-[10px] text-warm-300 ml-1.5">' + room.count + ' kişi</span><span class="ml-auto flex gap-1">' + (room.tags || []).map(tg => '<span class="px-1.5 py-0.5 rounded bg-warm-800 text-[9px] text-warm-300">' + escapeHtml(tg) + '</span>').join('') + '</span></div>' +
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
    '<div class="text-[11px] text-warm-400">🤫 Odalarda sohbet yok, yalnızca emoji tepkileri var.</div>' +
    '<button type="submit" class="' + UI_BTN_PRIMARY + '">Odayı Kur ve Linki Al</button></form>';
}

function saveNewRoom(ev) {
  ev.preventDefault();
  const v = id => document.getElementById(id).value;
  if (netSend({ t: 'create', name: v('nrName').trim(), tech: v('nrTech'), private: v('nrPrivate') === '1', max: Number(v('nrMax')) })) closeAppSheet('sheetRoomCreate');
}

function onlineOpenRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { appToast('Oda kodu en az 4 karakter olmalı'); return; }
  if (document.getElementById('onlineHub') == null || document.getElementById('onlineHub').classList.contains('hidden')) openOnlineHub('rooms');
  onlineTab = 'rooms';
  onlineSub = { kind: 'room', code };
  delete net.look[code];
  if (net.ready) netSend({ t: 'look', code });
  renderOnlineHub();
}

function roomByCode(code) {
  const S = net.S;
  if (!S) return null;
  if (S.room && S.room.code === code) return S.room;
  const seen = net.look[code];
  return S.rooms.concat(S.mine).find(r => r.code === code) || (seen && seen !== 'none' ? seen : null);
}

function onlineRoomHtml(code) {
  const room = roomByCode(code);
  const back = '<button type="button" onclick="onlineSub=null; renderOnlineHub()" class="text-[11px] font-bold text-warm-400 mb-2">◀ Odalar</button>';
  if (!room) return back + '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-4 text-center text-xs text-warm-300">' + (net.look[code] === 'none' ? 'Bu kodla açık bir oda yok. Kodu kontrol et ya da yeni bir oda kur.' : 'Oda yükleniyor…') + '</div>';
  const t = roomTimer(room);
  const mine = net.S.room === room, inRoom = mine && !!roomSess;
  const desk = u => {
    const isMe = u.id === onlineState.id;
    return '<button type="button" onclick="openPerson(\'' + u.id + '\')" class="rounded-xl ' + (isMe ? 'bg-terracotta-950/50 border-terracotta-500/50' : 'bg-warm-900 border-warm-800') + ' border p-2 flex flex-col items-center gap-1 text-center min-w-0">' +
      '<span class="relative">' + avatarImgHtml(u.avatar, 'w-14 h-14 rounded-xl ' + frameCls(u.frame)) +
      '<span class="absolute -bottom-1 -right-1 text-sm">' + (u.studying ? '🔥' : u.onBreak ? '☕' : '💤') + '</span></span>' +
      '<span class="text-[11px] font-extrabold text-white truncate w-full">' + noTr(u.name) + (isMe ? ' <span>(sen)</span>' : '') + '</span>' +
      (u.subject ? subjectChipHtml(u.subject) : '<span class="text-[9px] text-warm-500">—</span>') +
      (u.todayMin != null ? '<span class="text-[9px] text-warm-400">' + fmtMinutes(u.todayMin) + ' bugün</span>' : '') + '</button>';
  };
  return back +
    '<div class="rounded-2xl border border-warm-700 bg-gradient-to-br from-warm-900 to-terracotta-950/40 p-3">' +
      '<div class="flex items-center gap-2 min-w-0"><span class="text-3xl shrink-0">' + room.emoji + '</span><div class="flex-1 min-w-0"><div class="text-base font-extrabold text-white truncate">' + escapeHtml(room.name) + '</div>' +
      '<div class="text-[11px] text-warm-400">' + room.count + ' kişi • ' + t.tech.icon + ' ' + escapeHtml(t.tech.shortName) + ' • Kod: <b class="font-mono text-warm-100 tracking-widest">' + room.code + '</b></div></div>' +
      '<button type="button" onclick="shareRoom(\'' + room.code + '\')" class="' + UI_BTN_GHOST + ' shrink-0">🔗 Davet</button></div>' +
      '<div class="mt-3 flex items-center gap-3">' +
        '<div class="flex-1 rounded-xl bg-warm-950/80 border border-warm-800 p-2 text-center"><div class="text-[10px] font-bold ' + (t.work ? 'text-terracotta-300' : 'text-sage-300') + '">' + (t.work ? '🔥 ORTAK ODAK' : '☕ ORTAK MOLA') + '</div>' +
        '<div class="font-mono-timer text-3xl sm:text-4xl font-extrabold text-white" data-room-timer="' + room.code + '">' + mmss(t.left) + '</div></div>' +
        '<div class="flex flex-col gap-1.5 shrink-0">' +
          (inRoom ? '<span class="px-3 py-2 rounded-xl bg-sage-600/20 border border-sage-500/40 text-sage-200 text-xs font-extrabold text-center">✓ Bu odadasın</span><button type="button" onclick="leaveOnlineRoom()" class="' + UI_BTN_GHOST + '">Odadan çık</button>'
            : '<button type="button" onclick="joinOnlineRoom(\'' + room.code + '\')" class="' + UI_BTN_PRIMARY + '">▶ Birlikte Çalış</button>') +
        '</div></div>' +
      '<div class="mt-2 text-[10px] text-amber-200/90">🎟️ Bu odada seansını tamamlarsan +1 bonus bilet kazanırsın.</div>' +
    '</div>' +
    (mine ? '<div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">' + ['👏', '🔥', '💪', '☕', '🧠', '🎉'].map(e => '<button type="button" onclick="roomReact(\'' + e + '\')" class="shrink-0 w-11 h-11 rounded-xl bg-warm-900 border border-warm-800 text-xl active:scale-90 transition">' + e + '</button>').join('') +
      '<span class="text-[10px] text-warm-500 shrink-0 ml-1">Sessiz oda: sadece tepki</span></div>' +
      sectionTitle('Masalar (' + room.count + ')') +
      '<div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">' + room.members.map(desk).join('') + '</div>' : '');
}

function shareRoom(code) { shareLink(inviteLink('oda', code), tr('Benimle ders çalış! Oda kodu') + ': ' + code); }

// ---------------------------------------------------------------- FRIENDS
function onlineFriendsHtml() {
  const S = net.S || { friends: [], incoming: [], sent: [] };
  const code = onlineState.code || '…';
  const friends = S.friends.slice().sort((a, b) => (b.studying - a.studying) || (b.online - a.online));
  return '<div class="rounded-2xl bg-warm-900 border border-warm-800 p-3 flex flex-col sm:flex-row gap-2 sm:items-center">' +
    '<div class="flex-1 min-w-0"><div class="text-[10px] text-warm-400">Arkadaş kodun</div><div class="text-lg font-extrabold font-mono text-white tracking-widest">' + code + '</div></div>' +
    '<div class="flex gap-1.5"><button type="button" onclick="copyText(onlineState.code, \'📋 Kodun kopyalandı\')" class="' + UI_BTN_GHOST + '">📋 Kopyala</button>' +
    '<button type="button" onclick="shareMyCode()" class="' + UI_BTN_ACCENT + '">🔗 Link Gönder</button></div></div>' +
    '<form onsubmit="event.preventDefault(); addFriendByCode()" class="mt-2 flex gap-1.5"><input id="friendCodeInput" value="' + escapeHtml(onlineFriendPrefill) + '" maxlength="7" autocomplete="off" placeholder="Arkadaş kodu (#AB12CD)" class="' + UI_INPUT + ' flex-1 uppercase" /><button class="' + UI_BTN_PRIMARY + ' shrink-0">Ekle</button></form>' +
    (S.incoming.length ? sectionTitle('Gelen istekler') + S.incoming.map(u =>
      '<div class="flex items-center gap-2.5 p-2 rounded-xl bg-warm-900 border border-warm-800 mb-1.5">' + avatarImgHtml(u.avatar, 'w-10 h-10 rounded-xl') +
        '<div class="flex-1 min-w-0"><div class="text-xs font-extrabold text-white truncate">' + noTr(u.name) + '</div><div class="text-[10px] text-warm-400 truncate">' + (ONLINE_STATUSES[u.status] || '') + '</div></div>' +
        '<button type="button" onclick="netSend({ t: \'friendAns\', id: \'' + u.id + '\', ok: true })" class="px-2.5 py-1.5 rounded-lg bg-sage-600 text-white text-[11px] font-extrabold">Kabul</button>' +
        '<button type="button" onclick="netSend({ t: \'friendAns\', id: \'' + u.id + '\', ok: false })" aria-label="Reddet" class="px-2.5 py-1.5 rounded-lg bg-warm-800 text-warm-300 text-[11px] font-extrabold">✕</button></div>').join('') : '') +
    sectionTitle('Arkadaşların (' + friends.length + ')') +
    (friends.length ? '<div class="flex flex-col gap-1.5">' + friends.map(personRowHtml).join('') + '</div>'
      : '<div class="text-[11px] text-warm-400">Henüz arkadaşın yok. Kodunu paylaş ya da çevrimiçi listesinden birini ekle.</div>') +
    (S.sent.length ? sectionTitle('Gönderdiklerin') + S.sent.map(u => '<div class="flex items-center justify-between p-2 rounded-xl bg-warm-900 border border-warm-800 mb-1.5 text-[11px]"><span class="text-warm-100">' + noTr(u.name) + '</span><span class="text-warm-500">⏳ Onay bekliyor</span></div>').join('') : '');
}

function addFriendByCode() {
  const v = document.getElementById('friendCodeInput').value.trim().toUpperCase().replace('#', '');
  if (v.length !== 6) { appToast('Arkadaş kodu 6 karakter olmalı'); return; }
  if ('#' + v === onlineState.code) { appToast('Bu senin kendi kodun 🙂'); return; }
  if (netSend({ t: 'friend', code: v })) document.getElementById('friendCodeInput').value = '';
}

function nudgeFriend(id) {
  const u = findPerson(id);
  if (u && u.online && !u.away) { if (netSend({ t: 'nudge', id })) appToast('👋 ' + noTr(u.name) + ' <span>dürtüldü</span>'); }
  else appToast(NET_ERR.away);
}

// ---------------------------------------------------------------- LEADERBOARD
function onlineBoardHtml() {
  const chip = (cur, val, label, setter) => '<button type="button" onclick="' + setter + '=\'' + val + '\'; renderOnlineHub()" class="flex-1 py-1.5 rounded-lg text-[11px] font-extrabold ' + (cur === val ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-300') + '">' + label + '</button>';
  const ex = typeof examPrimary === 'function' ? examPrimary() : null;
  if (!ex && onlineLbScope === 'exam') onlineLbScope = 'friends';
  const key = onlineLbPeriod + '|' + onlineLbScope, b = net.board[key];
  if (net.ready && (!b || Date.now() - b.at > 20000) && !(net.boardAsk && net.boardAsk.key === key && Date.now() - net.boardAsk.at < 5000)) {
    net.boardAsk = { key, at: Date.now() };
    netSend({ t: 'board', period: onlineLbPeriod, scope: onlineLbScope });
  }
  const tabs = '<div class="flex gap-1 mb-1.5">' + chip(onlineLbPeriod, 'day', 'Bugün', 'onlineLbPeriod') + chip(onlineLbPeriod, 'week', 'Bu Hafta', 'onlineLbPeriod') + chip(onlineLbPeriod, 'month', 'Bu Ay', 'onlineLbPeriod') + '</div>' +
    '<div class="flex gap-1 mb-3">' + chip(onlineLbScope, 'friends', '👥 Arkadaşlar', 'onlineLbScope') + (ex ? chip(onlineLbScope, 'exam', '🎯 ' + escapeHtml(ex.name) + ' adayları', 'onlineLbScope') : '') + chip(onlineLbScope, 'all', '🌍 Genel', 'onlineLbScope') + '</div>';
  if (!b) return tabs + '<div class="text-center text-xs text-warm-400 py-6">Sıralama yükleniyor…</div>';
  const rows = b.rows, me = b.mine, top = rows.slice(0, 3);
  const podiumOrder = [top[1], top[0], top[2]].filter(Boolean);
  const heights = { 1: 'h-24', 2: 'h-16', 3: 'h-12' };
  return tabs +
    '<div class="flex items-end justify-center gap-2 sm:gap-4 mb-3 pt-4">' + podiumOrder.map(r =>
      '<div class="flex flex-col items-center gap-1 w-24 sm:w-28">' + (r.place === 1 ? '<span class="text-xl">👑</span>' : '') +
        avatarImgHtml(r.avatar, (r.place === 1 ? 'w-16 h-16' : 'w-12 h-12') + ' rounded-2xl ' + (r.me ? 'ring-2 ring-terracotta-400' : '')) +
        '<div class="text-[11px] font-extrabold text-white truncate max-w-full">' + noTr(r.name) + '</div><div class="text-[10px] text-warm-300">' + fmtMinutes(r.min) + '</div>' +
        '<div class="w-full ' + heights[r.place] + ' rounded-t-xl flex items-start justify-center pt-1 text-lg font-extrabold ' + (r.place === 1 ? 'bg-yellow-500/30 text-yellow-200' : r.place === 2 ? 'bg-slate-400/25 text-slate-200' : 'bg-orange-700/30 text-orange-200') + '">' + r.place + '</div></div>').join('') + '</div>' +
    '<div class="flex flex-col gap-1">' + rows.slice(3, 20).map(boardRowHtml).join('') + '</div>' +
    (me.place > 20 ? '<div class="mt-1 text-center text-warm-600">⋯</div>' + boardRowHtml(me) : '') +
    (rows.length < 2 ? '<div class="text-center text-[11px] text-warm-400">Bu listede henüz başka kimse yok. Genel sıralamada yalnızca süresini herkese açanlar görünür.</div>' : '') +
    '<div class="sticky bottom-0 mt-3 rounded-xl bg-terracotta-950/90 backdrop-blur border border-terracotta-500/50 p-2 flex items-center gap-2 text-xs">' +
      '<span class="font-extrabold text-terracotta-200">Sen: #' + me.place + '</span><span class="text-warm-300">' + fmtMinutes(me.min) + '</span>' +
      (b.above ? '<span class="ml-auto text-[10px] text-warm-400"><span>Bir üsttekiyle fark:</span> <b class="text-white">' + fmtMinutes(b.above.min - me.min) + '</b></span>' : '') + '</div>';
}

function boardRowHtml(r) {
  return '<div class="flex items-center gap-2 p-1.5 rounded-xl ' + (r.me ? 'bg-terracotta-950/60 border border-terracotta-500/50' : 'bg-warm-900 border border-warm-800') + '">' +
    '<span class="w-7 text-center text-xs font-extrabold text-warm-400">' + r.place + '</span>' + avatarImgHtml(r.avatar, 'w-8 h-8 rounded-lg') +
    '<span class="flex-1 min-w-0 text-xs font-bold truncate ' + (r.me ? 'text-terracotta-100' : 'text-warm-100') + '">' + noTr(r.name) + (r.me ? ' <span>(sen)</span>' : '') + '</span>' +
    '<span class="text-[10px] text-amber-300">🔥' + r.streak + '</span><span class="w-16 text-right text-[11px] font-extrabold text-white">' + fmtMinutes(r.min) + '</span></div>';
}

// ---------------------------------------------------------------- PROFILE / AVATAR PICKER
const PRESET_AVATAR_SEEDS = ['p-lofi', 'p-kitap', 'p-gece', 'p-kahve', 'p-yildiz', 'p-bahar', 'p-deniz', 'p-orman', 'p-sakura', 'p-robot', 'p-kedi', 'p-kar'];

function onlineProfileHtml() {
  const p = myProfile(), st = myStats();
  const usingRoom = !p.avatar;
  const roomCfg = typeof avatarConfig !== 'undefined' ? avatarConfig : null;
  const ex = typeof examPrimary === 'function' ? examPrimary() : null;
  return '<div class="grid md:grid-cols-[260px,1fr] gap-3">' +
    '<div class="rounded-2xl bg-warm-900 border border-warm-700 p-3 flex flex-col items-center gap-2 text-center">' +
      avatarImgHtml(myAvatarCfg(), 'w-32 h-32 rounded-3xl ' + frameCls(onlineState.frame)) +
      '<div class="text-base font-extrabold text-white">' + noTr(p.name) + '</div><div class="text-[10px] font-mono text-warm-400">' + onlineState.code + '</div>' +
      (ex ? '<span class="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-bold text-amber-200">🎯 ' + escapeHtml(ex.name) + ' adayı</span>' : '') +
      '<div class="grid grid-cols-3 gap-1 w-full text-[10px]"><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + fmtMinutes(st.weekMin) + '</b>hafta</div><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + st.streak + '</b>gün seri</div><div class="rounded-lg bg-warm-950 p-1"><b class="block text-white text-xs">' + (net.S ? net.S.friends.length : 0) + '</b>arkadaş</div></div>' +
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
        return '<button type="button" ' + (ok ? 'onclick="onlineState.frame=\'' + f.id + '\'; saveOnline(); netSendProfile(); renderOnlineHub()"' : 'disabled') + ' class="frame-pick ' + (sel ? 'is-sel ' : '') + (ok ? '' : 'is-locked') + '" title="' + (f.label || f.name) + '">' +
          '<span class="relative block">' + avatarImgHtml(myAvatarCfg(), 'w-12 h-12 rounded-xl ' + f.cls) + (ok ? '' : '<span class="absolute inset-0 flex items-center justify-center text-base">🔒</span>') + '</span>' +
          '<span class="text-[9px] font-bold leading-tight text-center ' + (ok ? 'text-warm-200' : 'text-warm-500') + '">' + (ok ? f.name : f.label) + '</span></button>';
      }).join('') + '</div></div>' +
      '<form onsubmit="saveOnlineProfile(event)" class="' + UI_CARD + ' flex flex-col gap-2"><div class="text-xs font-extrabold text-white">👤 Profil</div>' +
        '<label class="text-[10px] font-bold text-warm-400">Kullanıcı adı<input id="opName" minlength="3" maxlength="16" required value="' + escapeHtml(p.name) + '" class="' + UI_INPUT + ' mt-0.5" /></label>' +
        '<label class="text-[10px] font-bold text-warm-400">Durum mesajı<select id="opStatus" class="' + UI_INPUT + ' mt-0.5">' + ONLINE_STATUSES.map((s, i) => '<option value="' + i + '"' + (p.status === i ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
        '<label class="text-[10px] font-bold text-warm-400">Çalışma süremi kimler görsün?<select id="opPrivacy" class="' + UI_INPUT + ' mt-0.5">' +
          [['all', '🌍 Herkes (genel sıralamada görünürüm)'], ['friends', '👥 Sadece arkadaşlarım'], ['none', '🙈 Kimse (sıralamaya girmem)']].map(([v, l]) => '<option value="' + v + '"' + (p.privacy === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
        '<label class="flex items-center gap-2 text-xs text-warm-200"><input id="opVisible" type="checkbox" ' + (p.visible ? 'checked' : '') + ' class="w-4 h-4 accent-sage-500" /><span>Çevrimiçi listesinde görün</span></label>' +
        '<button class="' + UI_BTN_PRIMARY + '">💾 Kaydet</button></form>' +
      '<button type="button" onclick="askEraseOnline()" class="text-[11px] font-bold text-rose-300 underline">Çevrimiçi hesabımı sil</button>' +
    '</div></div>';
}

function pickOnlineAvatar(seed) {
  const p = myProfile();
  if (!seed) p.avatar = null;
  else p.avatar = Object.assign(randomAvatarCfg(seed), { __seed: seed });
  saveOnline();
  netSendProfile();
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
  netSendProfile();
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
    if (m.classList.contains('hidden')) { m.style.zIndex = ''; avatarPortraitCache.clear(); netSendProfile(); renderOnlineHub(); }
  }).observe(m, { attributes: true, attributeFilter: ['class'] });
}

function saveOnlineProfile(ev) {
  ev.preventDefault();
  const p = myProfile();
  p.name = document.getElementById('opName').value.trim().slice(0, 16) || p.name;
  p.status = Number(document.getElementById('opStatus').value);
  p.visible = document.getElementById('opVisible').checked;
  p.privacy = document.getElementById('opPrivacy').value;
  saveOnline();
  netSendProfile();
  net.board = {};
  renderOnlineHub();
  appToast('✅ Profil kaydedildi');
}

function netSendProfile() { if (net.ready) netSend({ t: 'profile', profile: profilePayload() }); }

function askEraseOnline() {
  const body = appSheet('sheetErase', 'Çevrimiçi hesabımı sil');
  body.innerHTML = '<p class="text-xs text-warm-200 mb-3">Sunucudaki takma adın, arkadaşların, odaların ve çalışma sürelerin kalıcı olarak silinir. Bu cihazdaki kayıtların ve ilerlemen kalır.</p>' +
    '<div class="grid grid-cols-2 gap-1.5"><button type="button" onclick="closeAppSheet(\'sheetErase\')" class="' + UI_BTN_GHOST + '">Vazgeç</button>' +
    '<button type="button" onclick="closeAppSheet(\'sheetErase\'); netSend({ t: \'erase\' })" class="' + UI_BTN_ACCENT + '">Hesabımı sil</button></div>';
}

// ---------------------------------------------------------------- TICKER
function tickOnline() {
  const hub = document.getElementById('onlineHub');
  if (!hub || hub.classList.contains('hidden')) return;
  if (hubStale) { hubStale = false; onlineRefresh(); }
  hub.querySelectorAll('[data-fr-timer]').forEach(el => { el.textContent = mmss((Number(el.dataset.frTimer) - serverNow()) / 1000); });
  hub.querySelectorAll('[data-room-timer]').forEach(el => {
    const room = roomByCode(el.dataset.roomTimer);
    if (room) el.textContent = mmss(roomTimer(room).left);
  });
}

// ---------------------------------------------------------------- ONLINE TOUR
// Çevrimiçi ekranın kendi eğitimi. İlk açılışta çevrimiçi seçilirse odanın
// turu yerine bu gösterilir; odanın turu kullanıcı odasına dönünce başlar.
const ONLINE_TOUR_KEY = 'studyWithMe_onlineTour_v2';
let onlineTourStep = -1;
function onlineTourDone() { try { return localStorage.getItem(ONLINE_TOUR_KEY) === 'done'; } catch (e) { return true; } }

const ONLINE_TOUR = [
  { tab: 'home', text: 'Çevrimiçi dünyaya hoş geldin! 🌐 Burada şu an uygulamada olan gerçek kişileri görürsün. Birini davet et ya da <b>Eşleş</b> tuşuna bas, birlikte çalışın.' },
  { tab: 'rooms', target: 'rooms', text: '📚 <b>Odalar:</b> bir oda kur ya da arkadaşının <b>oda kodunu</b> girerek aynı odada çalışın. Sayaç herkes için ortak işler, mola da birlikte verilir.' },
  { tab: 'friends', target: 'friends', text: '👥 <b>Arkadaşlar:</b> arkadaş kodunu ya da davet linkini paylaş, arkadaşlarını ekle. Kimin şu an çalıştığını buradan görürsün.' },
  { tab: 'board', target: 'board', text: '🏆 <b>Sıralama:</b> haftalık ve aylık çalışma süreleri yarışır. Süreni kimlerin göreceğini profilden seçebilirsin.' },
  { tab: 'profile', target: 'profile', text: '🧑‍🎨 <b>Profil:</b> avatarını ve <b>çerçeveni</b> seç. Seri yaptıkça ve çalıştıkça yeni çerçeveler açılır 🖼️' },
  { tab: 'home', target: 'back', text: 'Kendi odana dönmek için sol üstteki <b>🏠</b> tuşuna bas. Tekrar gelmek istediğinde odandaki <b>Çevrimiçi</b> tuşu seni bekliyor!', last: true }
];

function onlineTourTargetEl(key) {
  const hub = document.getElementById('onlineHub');
  if (!hub || !key) return null;
  const sel = key === 'back' ? 'header button[onclick^="closeOnlineHub"]' : 'button[onclick="onlineGo(\'' + key + '\')"]';
  return [...hub.querySelectorAll(sel)].find(b => b.offsetParent !== null) || null;
}

function onlineTourMaybeStart() {
  if (!onlineState.accepted || onlineTourDone() || onlineTourStep >= 0) return;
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
