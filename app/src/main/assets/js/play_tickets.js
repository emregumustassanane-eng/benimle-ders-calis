// =========================================================================
// OYUN BİLETİ — keeps break games from eating study time, without ever
// cutting a game short.
//  - A finished focus session earns tickets: 1 per started 25 minutes
//    (a 50-min session = 2). At most TICKET_CAP can be stored.
//  - One ticket starts one round. A round always runs to its natural end
//    (game over / win); nothing interrupts it, however long it takes.
//  - After the round ends, a card offers "play again for 1 ticket" or, when
//    there are none left, a friendly invitation to start a session.
//  - While a focus session is running the game hall stays closed.
//  - Free (no ticket): Günün Kelimesi (it has its own daily limit), plus the
//    avatar / room / chest / pet screens, which are rewards in themselves.
// =========================================================================
const TICKET_KEY = 'studyWithMe_tickets_v1';
const TICKET_CAP = 3;
const TICKET_FREE_GAMES = ['wordle'];

const ticketState = { tickets: 1, earned: 0, spent: 0, best: {} };
try { Object.assign(ticketState, JSON.parse(localStorage.getItem(TICKET_KEY) || '{}')); } catch (e) {}

let ticketRound = { gameId: null, active: false, ended: false, lastScore: null };

function saveTickets() {
  try { localStorage.setItem(TICKET_KEY, JSON.stringify(ticketState)); } catch (e) {}
  renderTicketPills();
}

function ticketsUnlimited() {
  return typeof ecoDevActive === 'function' && ecoDevActive();
}

function ticketCount() { return ticketsUnlimited() ? Infinity : ticketState.tickets; }

function ticketsForSession(workMin) {
  return Math.max(1, Math.ceil((workMin - 2) / 25));
}

// Returns how many tickets were actually added (the cap may swallow some).
function ticketEarn(n) {
  const before = ticketState.tickets;
  ticketState.tickets = Math.min(TICKET_CAP, ticketState.tickets + n);
  ticketState.earned += ticketState.tickets - before;
  saveTickets();
  return ticketState.tickets - before;
}

function ticketSpend() {
  if (ticketsUnlimited()) return true;
  if (ticketState.tickets <= 0) return false;
  ticketState.tickets--;
  ticketState.spent++;
  saveTickets();
  return true;
}

function focusRunning() {
  return typeof timerState !== 'undefined' && timerState.running && timerState.phase === 'work';
}

function renderTicketPills() {
  const n = ticketsUnlimited() ? '∞' : ticketState.tickets + '/' + TICKET_CAP;
  document.querySelectorAll('[data-tickets]').forEach(el => { el.textContent = n; });
}

function ticketDotsHtml() {
  if (ticketsUnlimited()) return '<span class="text-amber-300 font-extrabold">∞</span>';
  let s = '';
  for (let i = 0; i < TICKET_CAP; i++) s += '<span class="inline-block text-base leading-none ' + (i < ticketState.tickets ? '' : 'opacity-25 grayscale') + '">🎟️</span>';
  return s;
}

// ---------------------------------------------------------------- GAME HALL
// Replaces the old "only techniques with < 15 min breaks" rule.
function renderGamesModal() {
  const lock = document.getElementById('longBreakLockView');
  const hall = document.getElementById('unlockedArcadeView');
  const badge = document.getElementById('gameModalRuleBadge');
  if (focusRunning()) {
    hall.classList.add('hidden');
    lock.classList.remove('hidden');
    lock.innerHTML =
      '<div class="w-16 h-16 rounded-2xl bg-terracotta-500/20 border border-terracotta-500/40 flex items-center justify-center text-3xl">📚</div>' +
      '<h3 class="text-lg font-extrabold text-terracotta-200">Odak sürerken oyun salonu kapalı</h3>' +
      '<p class="text-xs sm:text-sm text-warm-300 leading-relaxed">Seansın bitince bilet kazanacaksın. Kalan süre: <b class="font-mono-timer text-white">' + formatTimerSeconds(timerState.remainingSec) + '</b></p>' +
      '<button type="button" onclick="openModal(\'none\')" class="' + UI_BTN_PRIMARY + '">📚 Çalışmaya Dön</button>';
    if (badge) { badge.textContent = '🔒 Odak modu'; badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-terracotta-500/20 text-terracotta-300 border border-terracotta-500/40'; }
    return;
  }
  lock.classList.add('hidden');
  hall.classList.remove('hidden');
  if (badge) { badge.innerHTML = '🎟️ <span data-tickets></span> bilet'; badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40'; }
  const intro = hall.querySelector('p');
  if (intro) {
    intro.innerHTML = ticketCount() > 0
      ? '<span class="inline-flex items-center gap-1 align-middle">' + ticketDotsHtml() + '</span> Bir bilet bir tur. Başlayan tur asla yarıda kesilmez. <b class="text-sage-300">Günün Kelimesi biletsiz.</b>'
      : '<span class="inline-flex items-center gap-1 align-middle">' + ticketDotsHtml() + '</span> Biletin kalmadı. Bir odak seansı bitir, bilet kazan! <button type="button" onclick="closeGameAndReturn(); requestStartMenu();" class="ml-1 px-2 py-0.5 rounded-lg bg-sage-600 text-white text-[10px] font-extrabold">▶ Seans Başlat</button>';
  }
  if (typeof renderBreakGameList === 'function') renderBreakGameList(document.getElementById('breakGamesListContainer'));
  decorateGameListWithTickets();
  renderTicketPills();
}

function decorateGameListWithTickets() {
  const box = document.getElementById('breakGamesListContainer');
  if (!box) return;
  box.querySelectorAll('button[onclick^="openBreakGame"]').forEach(btn => {
    const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1];
    const free = TICKET_FREE_GAMES.includes(id);
    const tag = document.createElement('div');
    tag.className = 'text-[9px] font-extrabold ' + (free ? 'text-sage-300' : 'text-amber-300');
    const best = ticketState.best[id];
    tag.textContent = (free ? '✓ Biletsiz' : '🎟️ 1 bilet') + (best != null ? ' • Rekor ' + best : '');
    btn.appendChild(tag);
    if (!free && ticketCount() <= 0) btn.classList.add('opacity-50');
  });
}

// Wraps js/break_games.js openBreakGame so a ticket is checked and spent.
const _openBreakGameRaw = window.openBreakGame;
window.openBreakGame = function (id, opts) {
  opts = opts || {};
  if (focusRunning()) { appToast('📚 Odak sürerken oyun yok. Seans bitince bilet kazanırsın!'); return; }
  const free = TICKET_FREE_GAMES.includes(id) || opts.prepaid;
  if (!free && !ticketSpend()) { showNoTicketCard(id); return; }
  ticketRound = { gameId: id, active: true, ended: false, lastScore: null, free, duel: opts.duel || null };
  _openBreakGameRaw(id);
  if (!free) appToast('🎟️ 1 bilet kullanıldı • Kalan: ' + (ticketsUnlimited() ? '∞' : ticketState.tickets));
};

function showNoTicketCard(id) {
  const meta = (typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : []).find(g => g.id === id) || {};
  const body = appSheet('sheetNoTicket', '🎟️ Biletin kalmadı');
  const best = ticketState.best[id];
  body.innerHTML = '<div class="text-center flex flex-col items-center gap-2 py-2">' +
    '<div class="text-5xl">' + (meta.icon || '🎮') + '</div>' +
    '<div class="text-sm font-extrabold text-white">' + (best != null ? 'Rekorun ' + best + '! Rövanş için hazır mısın?' : (meta.name || 'Bu oyun') + ' seni bekliyor!') + '</div>' +
    '<p class="text-xs text-warm-300 max-w-xs">Bir odak seansı bitirince bilet kazanırsın: her 25 dakika 1 bilet (en fazla ' + TICKET_CAP + ').</p>' +
    '<div class="flex gap-1 my-1">' + ticketDotsHtml() + '</div>' +
    '<div class="grid grid-cols-2 gap-1.5 w-full max-w-xs">' +
      '<button type="button" onclick="closeAppSheet(\'sheetNoTicket\')" class="' + UI_BTN_GHOST + '">Sonra</button>' +
      '<button type="button" onclick="closeAppSheet(\'sheetNoTicket\'); closeGameAndReturn(); requestStartMenu();" class="' + UI_BTN_PRIMARY + '">▶ Seans Başlat</button>' +
    '</div>' +
    '<button type="button" onclick="closeAppSheet(\'sheetNoTicket\'); closeGameAndReturn(); openBreakGame(\'wordle\');" class="text-[11px] font-bold text-sage-300 underline">veya biletsiz Günün Kelimesi\'ni oyna</button>' +
  '</div>';
}

// Round-end detection: games report 'win' / 'score' / 'lose' through
// window.onBreakGameEvent. We chain onto the existing (achievements) handler.
const _prevBreakGameEvent = window.onBreakGameEvent;
window.onBreakGameEvent = function (type, gameId, extra) {
  try { if (typeof _prevBreakGameEvent === 'function') _prevBreakGameEvent(type, gameId, extra); } catch (e) {}
  if (type !== 'win' && type !== 'score' && type !== 'lose') return;
  const score = extra && extra.score != null ? extra.score : null;
  if (score != null && extra.unit !== 'ms') {
    if (ticketState.best[gameId] == null || score > ticketState.best[gameId]) { ticketState.best[gameId] = score; saveTickets(); }
  } else if (score != null && extra.unit === 'ms') {
    if (ticketState.best[gameId] == null || score < ticketState.best[gameId]) { ticketState.best[gameId] = score; saveTickets(); }
  }
  if (!ticketRound.active || ticketRound.gameId !== gameId || ticketRound.ended) return;
  ticketRound.ended = true;
  ticketRound.lastScore = score;
  ticketRound.result = type;
  if (typeof onlineDuelRoundEnded === 'function' && ticketRound.duel) onlineDuelRoundEnded(ticketRound, extra || {});
  if (ticketRound.free) return;
  // Let the game show its own win/game-over screen first.
  setTimeout(showRoundEndCard, 1400);
};

function showRoundEndCard() {
  const area = document.getElementById('breakGameArea');
  const ov = document.getElementById('breakGameOverlay');
  if (!area || !ov || ov.style.display === 'none') return;
  let card = document.getElementById('ticketRoundCard');
  if (card) card.remove();
  card = document.createElement('div');
  card.id = 'ticketRoundCard';
  card.className = 'absolute inset-0 z-30 bg-warm-950/80 backdrop-blur-sm flex items-center justify-center p-4';
  const has = ticketCount() > 0;
  const id = ticketRound.gameId;
  const best = ticketState.best[id];
  const scoreLine = ticketRound.lastScore != null
    ? '<div class="text-sm text-warm-200">Skor: <b class="text-white">' + ticketRound.lastScore + '</b>' + (best != null ? ' • Rekor: <b class="text-amber-300">' + best + '</b>' : '') + '</div>'
    : '';
  card.innerHTML = '<div class="w-full max-w-xs rounded-2xl bg-warm-900 border border-warm-700 p-4 text-center flex flex-col gap-2 shadow-2xl">' +
    '<div class="text-3xl">' + (ticketRound.result === 'lose' ? '💪' : '🏁') + '</div>' +
    '<div class="text-base font-extrabold text-white">Tur bitti!</div>' + scoreLine +
    '<div class="flex justify-center gap-1">' + ticketDotsHtml() + '</div>' +
    (has
      ? '<button type="button" onclick="ticketPlayAgain()" class="' + UI_BTN_ACCENT + '">🎟️ 1 Biletle Tekrar Oyna</button>' +
        '<button type="button" onclick="ticketBackToStudy()" class="' + UI_BTN_PRIMARY + '">📚 Çalışmaya Dön</button>'
      : '<div class="text-xs text-warm-300">' + (best != null ? 'Rekorun ' + best + '! ' : '') + 'Biletin kalmadı. Bir seans yapıp rövanş alalım mı?</div>' +
        '<button type="button" onclick="ticketBackToStudy(true)" class="' + UI_BTN_PRIMARY + '">▶ Seans Başlat</button>') +
    '<button type="button" onclick="peekRoundEnd()" class="text-[11px] font-bold text-warm-400">Skoruma bakayım</button>' +
  '</div>';
  area.appendChild(card);
}

// Shows the finished board again but keeps a click shield over it, so a new
// round can only be started through the ticket buttons.
function peekRoundEnd() {
  const card = document.getElementById('ticketRoundCard');
  if (!card) return;
  card.className = 'absolute inset-0 z-30 flex items-end justify-center p-3';
  const has = ticketCount() > 0;
  card.innerHTML = '<div class="w-full max-w-sm rounded-2xl bg-warm-900/95 border border-warm-700 p-2 flex items-center gap-2 shadow-2xl">' +
    '<span class="text-[11px] font-bold text-warm-200 flex-1">🏁 Tur bitti</span>' +
    (has ? '<button type="button" onclick="ticketPlayAgain()" class="px-2.5 py-1.5 rounded-lg bg-terracotta-600 text-white text-[11px] font-extrabold">🎟️ Tekrar</button>'
         : '<button type="button" onclick="ticketBackToStudy(true)" class="px-2.5 py-1.5 rounded-lg bg-sage-600 text-white text-[11px] font-extrabold">▶ Seans</button>') +
    '<button type="button" onclick="ticketBackToStudy()" class="px-2.5 py-1.5 rounded-lg bg-warm-800 text-warm-200 text-[11px] font-extrabold">Çık</button></div>';
}

function ticketPlayAgain() {
  if (!ticketSpend()) { showRoundEndCard(); return; }
  const card = document.getElementById('ticketRoundCard');
  if (card) card.remove();
  ticketRound.ended = false;
  ticketRound.lastScore = null;
  if (typeof restartBreakGame === 'function') restartBreakGame();
}

function ticketBackToStudy(start) {
  if (typeof closeBreakGame === 'function') closeBreakGame();
  ticketRound.active = false;
  if (typeof closeGameAndReturn === 'function') closeGameAndReturn();
  if (start && typeof requestStartMenu === 'function') requestStartMenu();
}

// The restart button (↻) in the game bar: free while the round is still
// going (same round), costs a ticket after the round has ended.
const _restartBreakGameRaw = window.restartBreakGame;
window.restartBreakGame = function () {
  if (ticketRound.active && ticketRound.ended && !ticketRound.free) {
    if (!ticketSpend()) { showRoundEndCard(); return; }
    ticketRound.ended = false;
  }
  const card = document.getElementById('ticketRoundCard');
  if (card) card.remove();
  _restartBreakGameRaw();
};

const _closeBreakGameRaw = window.closeBreakGame;
window.closeBreakGame = function () {
  ticketRound.active = false;
  _closeBreakGameRaw();
};
