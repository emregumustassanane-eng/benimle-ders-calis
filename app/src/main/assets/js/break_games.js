// =========================================================================
// MOLA OYUNLARI (BREAK GAMES) — fullscreen, touch-first mini-games
// Public API: BREAK_GAMES, renderBreakGameList(el), openBreakGame(id),
//             closeBreakGame(), restartBreakGame()
// Host hook:  window.onBreakGameEvent(type, gameId, extra) — 'open' | 'win' |
//             'daily_word_win' {tries} | 'score' {score}
// Every game draws into #breakGameArea and sizes itself from the area's real
// size, so nothing ever scrolls. All listeners/timers go through bgOn/bgEvery/
// bgLater/bgLoop so closing or restarting a game cleans everything up.
// =========================================================================

const BREAK_GAMES = [
  { id: 'wordle', name: 'Günün Kelimesi', icon: '🔤', desc: 'TDK sözlüğünden Günde 2 kelime, her biri için 25 dakika çalışma yeter.', badge: 'Günlük' },
  { id: 'snake', name: 'Piksel Yılan', icon: '🐍', desc: 'Yemleri topla, uza; duvara ve kendine çarpma.', badge: 'Arcade' },
  { id: 'mines', name: 'Mayın Tarlası', icon: '💣', desc: 'Sayılara bakarak mayınları bayrakla.', badge: 'Bulmaca' },
  { id: 'memory', name: 'Pati Hafıza', icon: '🐾', desc: 'Evcil hayvan çiftlerini en az hamlede eşleştir.', badge: 'Hafıza' },
  { id: 'xox', name: 'XOX', icon: '❌', desc: 'Yapay zekaya karşı üç taşı yan yana diz.', badge: 'vs AI' },
  { id: 'four', name: 'Dört Taş', icon: '🟠', desc: 'Sütunlara taş bırak, 4 tanesini hizala.', badge: 'vs AI' },
  { id: 'merge', name: '2048', icon: '➕', desc: 'Kaydır, aynı sayıları birleştir, 2048\'e ulaş.', badge: 'Bulmaca' },
  { id: 'slide', name: 'Kayan Sayılar', icon: '🔢', desc: '1–15 arası karoları kaydırıp sıraya diz.', badge: 'Bulmaca' },
  { id: 'simon', name: 'Renk Sırası', icon: '🎨', desc: 'Yanan renklerin sırasını aklında tut ve tekrarla.', badge: 'Hafıza' },
  { id: 'sudoku', name: 'Sudoku', icon: '🧩', desc: '9x9 tabloyu 1–9 rakamlarıyla tamamla.', badge: 'Bulmaca' },
  { id: 'hangman', name: 'Adam Asmaca', icon: '🪢', desc: 'Kategori ipucuyla gizli kelimeyi harf harf bul.', badge: 'Kelime' },
  { id: 'wordsearch', name: 'Kelime Avı', icon: '🔍', desc: 'Harf tablosunda saklı kelimeleri sürükleyerek bul.', badge: 'Kelime' },
  { id: 'bricks', name: 'Tuğla Kırıcı', icon: '🧱', desc: 'Topu sektir, bütün tuğlaları kır.', badge: 'Arcade' },
  { id: 'lights', name: 'Işıkları Söndür', icon: '💡', desc: 'Lambaya dokun, komşularıyla birlikte değişsin.', badge: 'Bulmaca' },
  { id: 'anagram', name: 'Kelime Karıştırma', icon: '🔀', desc: 'Karışık harflerden doğru kelimeyi kur.', badge: 'Kelime' },
  { id: 'reaction', name: 'Refleks Testi', icon: '⚡', desc: 'Ekran yeşile dönünce en hızlı sen dokun.', badge: 'Refleks' }
];

// Daily games (Günlük Oyunlar section; filled by js/board_games.js).
const BREAK_GAMES_DAILY = [];

const _bg = { id: null, inst: null, cleanups: [], audio: null, paused: false, revived: false };

function bgOn(target, ev, fn, opt) {
  target.addEventListener(ev, fn, opt);
  _bg.cleanups.push(() => target.removeEventListener(ev, fn, opt));
}
function bgEvery(fn, ms) {
  const h = setInterval(() => { if (!_bg.paused) fn(); }, ms);
  _bg.cleanups.push(() => clearInterval(h));
  return h;
}
function bgLater(fn, ms) {
  // While the "how to play" sheet is open the game is paused: wait it out.
  const run = () => { if (_bg.paused) { const h2 = setTimeout(run, 150); _bg.cleanups.push(() => clearTimeout(h2)); } else fn(); };
  const h = setTimeout(run, ms);
  _bg.cleanups.push(() => clearTimeout(h));
  return h;
}
function bgLoop(fn) {
  let id = 0, last = performance.now();
  const step = (t) => { const dt = Math.min(50, t - last); last = t; if (!_bg.paused) fn(dt, t); id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step);
  _bg.cleanups.push(() => cancelAnimationFrame(id));
}
function bgCleanup() {
  _bg.cleanups.splice(0).forEach(f => { try { f(); } catch (e) {} });
}

function bgBeep(freq, dur = 0.12, type = 'sine', vol = 0.08) {
  try {
    if (!_bg.audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      _bg.audio = new AC();
    }
    const ac = _bg.audio;
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur + 0.02);
  } catch (e) {}
}

function bgLoad(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function bgSave(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}

function bgPill(label, value, id) {
  return `<span class="px-2 py-1 rounded-lg bg-warm-900 border border-warm-700 whitespace-nowrap">${label} <b ${id ? `id="${id}"` : ''} class="text-amber-300">${value}</b></span>`;
}

// Standard 3-part game layout: info row / board (fills the rest) / controls.
function bgFrame(area) {
  area.innerHTML = `
    <div class="h-full w-full flex flex-col items-center gap-2 p-2 sm:p-3">
      <div data-r="info" class="w-full max-w-md flex items-center justify-center flex-wrap gap-1.5 text-[11px] font-bold text-warm-200 shrink-0"></div>
      <div data-r="board" class="flex-1 min-h-0 w-full flex items-center justify-center relative"></div>
      <div data-r="ctrl" class="w-full max-w-md shrink-0"></div>
    </div>`;
  const q = r => area.querySelector(`[data-r="${r}"]`);
  return { info: q('info'), board: q('board'), ctrl: q('ctrl') };
}

// Centered result card floating over the board.
// "Devam et" ekranı: oyuncu yanınca 5 saniye boyunca elmasla ya da reklam
// izleyerek kaldığı yerden devam edebilir. Süre dolarsa / vazgeçerse onGiveUp.
// Bir turda en fazla bir kez sunulur (_bg.revived; tur bitince sıfırlanır).
const BG_REVIVE_GEMS = 2;
const BG_REVIVE_SEC = 5;
function bgOfferRevive(boardEl, onRevive, onGiveUp) {
  const giveUp = () => { _bg.revived = false; onGiveUp(); };
  if (_bg.revived) { giveUp(); return; }
  const old = boardEl.querySelector('.bg-banner'); if (old) old.remove();
    const gems = typeof userGems !== 'undefined' ? userGems : 0;
  const canGems = gems >= BG_REVIVE_GEMS;
  const d = document.createElement('div');
  d.className = 'bg-banner absolute inset-0 z-10 flex items-center justify-center p-4 bg-warm-950/60';
  const R = 26, CIRC = 2 * Math.PI * R;
  d.innerHTML = `
    <div class="w-full max-w-xs rounded-2xl bg-warm-900 border-2 border-amber-400 shadow-2xl p-4 text-center flex flex-col items-center gap-2">
      <div class="text-base font-extrabold text-amber-300">Devam etmek ister misin?</div>
      <div style="position:relative;width:64px;height:64px">
        <svg width="64" height="64" viewBox="0 0 64 64" style="transform:rotate(-90deg)"><circle cx="32" cy="32" r="${R}" stroke="#3d332a" stroke-width="6" fill="none"/>
          <circle data-ring cx="32" cy="32" r="${R}" stroke="#fcd34d" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="${CIRC}" stroke-dashoffset="0" style="transition:stroke-dashoffset 1s linear"/></svg>
        <div data-count style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:#fff">${BG_REVIVE_SEC}</div>
      </div>
      <button type="button" data-rv="gems" class="w-full py-2.5 rounded-xl text-sm font-extrabold ${canGems ? 'bg-sky-600 text-white' : 'bg-warm-800 text-warm-500'}">💎 ${BG_REVIVE_GEMS} elmasla devam et</button>
      <button type="button" data-rv="ad" class="w-full py-2.5 rounded-xl bg-sage-600 text-white text-sm font-extrabold">📺 Reklam izle, devam et</button>
      <button type="button" data-rv="no" class="text-[11px] font-bold text-warm-400 underline">Vazgeç</button>
    </div>`;
  boardEl.appendChild(d);
  let left = BG_REVIVE_SEC, busy = false, done = false;
  const ring = d.querySelector('[data-ring]'), cnt = d.querySelector('[data-count]');
  const finish = ok => {
    if (done) return;
    done = true; clearInterval(iv); d.remove();
    if (ok) { _bg.revived = true; onRevive(); } else giveUp();
  };
  const iv = setInterval(() => {
    if (!d.isConnected) { clearInterval(iv); return; }
    if (busy || _bg.paused) return;
    left--;
    cnt.textContent = Math.max(0, left);
    ring.style.strokeDashoffset = String(CIRC * (1 - left / BG_REVIVE_SEC));
    if (left <= 0) finish(false);
  }, 1000);
  _bg.cleanups.push(() => clearInterval(iv));
  d.querySelector('[data-rv="gems"]').onclick = () => {
    if (done) return;
    if (!canGems) { if (typeof appToast === 'function') appToast('Yeterli elmasın yok 💎'); return; }
    userGems -= BG_REVIVE_GEMS;
    if (typeof updateCoinDisplays === 'function') updateCoinDisplays();
    finish(true);
  };
  d.querySelector('[data-rv="ad"]').onclick = () => {
    if (done || busy || typeof AD_SERVICE === 'undefined') return;
    busy = true;
    AD_SERVICE.showRewarded('revive').then(res => {
      busy = false;
      if (res && res.rewarded) finish(true);
      else if (!(res && res.silent) && typeof appToast === 'function') appToast('Reklam tamamlanmadı');
    });
  };
  d.querySelector('[data-rv="no"]').onclick = () => finish(false);
}

function bgBanner(boardEl, title, sub, btnLabel, onBtn) {
  const old = boardEl.querySelector('.bg-banner');
  if (old) old.remove();
  const d = document.createElement('div');
  d.className = 'bg-banner absolute inset-0 z-10 flex items-center justify-center p-4 bg-warm-950/60';
  d.innerHTML = `
    <div class="w-full max-w-xs rounded-2xl bg-warm-900 border-2 border-terracotta-500 shadow-2xl p-4 text-center">
      <div class="text-base font-extrabold text-amber-300 mb-1">${title}</div>
      <div class="text-[12px] text-warm-200 mb-3">${sub}</div>
      ${btnLabel ? `<button type="button" class="w-full py-2.5 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-sm font-extrabold">${btnLabel}</button>` : ''}
    </div>`;
  if (btnLabel) d.querySelector('button').onclick = () => { d.remove(); onBtn && onBtn(); };
  boardEl.appendChild(d);
}

function bgToast(area, msg) {
  let t = area.querySelector('.bg-toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'bg-toast absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-warm-50 text-warm-950 text-xs font-extrabold shadow-xl pointer-events-none transition-opacity duration-300';
    area.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.style.opacity = '0'; }, 1400);
}

// Swipe detection on an element -> cb('up'|'down'|'left'|'right')
function bgSwipe(el, cb) {
  let sx = 0, sy = 0, active = false;
  bgOn(el, 'touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; active = true; }, { passive: true });
  bgOn(el, 'touchmove', e => {
    if (!active) return;
    e.preventDefault();
    const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    sx = t.clientX; sy = t.clientY;
  }, { passive: false });
  bgOn(el, 'touchend', () => { active = false; }, { passive: true });
}

// Achievement hook: the host may define window.onBreakGameEvent(type, gameId, extra).
function bgReport(type, gameId, extra) {
  try { if (typeof window.onBreakGameEvent === 'function') window.onBreakGameEvent(type, gameId, extra || {}); } catch (e) {}
}

function bgFitCanvas(canvas, cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// =========================================================================
// 1. GÜNÜN KELİMESİ — daily 5-letter Turkish word guess
// =========================================================================
const bgUpperTR = s => s.toLocaleUpperCase('tr-TR');

// English mode (APP_LANG from js/i18n.js): word games use js/en_words.js
// (WordNet) and the A–Z keyboard. Turkish mode is unchanged.
const bgIsEn = () => typeof APP_LANG !== 'undefined' && APP_LANG !== 'tr';
// Other languages: Günün Kelimesi uses that language's own pack
// (js/words/<kod>.js → window.BG_WORDPACK, loaded by js/i18n.js). Hangman, Word
// Search and Scramble use the pack's themed word sets; Chinese has idioms
// instead (no letters), so its Hangman stays English.
const bgPack = () => {
  const p = window.BG_WORDPACK;
  return p && typeof APP_LANG !== 'undefined' && p.lang === APP_LANG ? p : null;
};
const bgPackSets = () => { const p = bgPack(); return p && p.sets ? p.sets : null; };
const bgPackRtl = () => !!(bgPack() && bgPack().rtl);
// On-screen keyboard rows of the pack without ENTER/DEL. Japanese adds the
// voiced and small kana as their own keys (Hangman has no typing cursor).
function bgPackLetterRows() {
  const p = bgPack();
  if (!p || !p.keys) return null;
  const rows = p.keys.map(r => r.filter(k => [...k].length === 1));
  if (p.mod) {
    const extra = [...new Set(Object.values(p.mod).join(''))];
    for (let i = 0; i < extra.length; i += 10) rows.push(extra.slice(i, i + 10));
  }
  return rows;
}
// Idioms for the Chinese boards: common ones, no shared layout needed.
const bgPackIdioms = () => { const p = bgPack(); return p && !p.sets && p.words && p.words[4] ? p.words[4].slice(0, 400).map(w => w[0]) : null; };
const bgWordEn = () => !bgPack() && bgIsEn() && typeof EN_WORDS !== 'undefined';
const bgUpperW = s => bgPack() ? s.toLocaleUpperCase(bgPack().locale) : (bgWordEn() ? s.toUpperCase() : bgUpperTR(s));
const bgWords5 = () => bgWordEn() ? EN_WORDS : TDK_WORDS;
const bgWords6 = () => bgWordEn() ? (typeof EN_WORDS6 !== 'undefined' ? EN_WORDS6 : undefined) : (typeof TDK_WORDS6 !== 'undefined' ? TDK_WORDS6 : undefined);
// Saved Wordle state is kept per language so switching never mixes progress.
const bgWordleKey = k => bgPack() ? k + '_' + bgPack().lang : (bgWordEn() ? k + '_en' : k);
const BG_EN_KEYS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
];

// Japanese keyboard: the ゛゜小 key cycles the last kana (か→が, は→ば→ぱ, つ→っ→づ…).
function bgKanaCycle(typing) {
  const p = bgPack();
  if (!p || !p.mod || !typing) return typing;
  const chars = [...typing], last = chars[chars.length - 1];
  for (const base in p.mod) {
    const cyc = [base, ...p.mod[base]];
    const i = cyc.indexOf(last);
    if (i >= 0) { chars[chars.length - 1] = cyc[(i + 1) % cyc.length]; return chars.join(''); }
  }
  return typing;
}

function bgTodayNum() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

// Her gün TDK listesinden iki kelime: 1. ve 2. oyun için ayrı.
const BG_WORDLE_GAMES_PER_DAY = 2;
const BG_WORDLE_MIN_PER_GAME = 25;

function bgWordIndex(n, slot) {
  const len = bgWords5().length;
  const first = ((n * 2654435761) >>> 0) % len;
  if (slot === 0) return first;
  const second = (((n + 7919) * 40503) >>> 0) % len;
  return second === first ? (first + 1) % len : second;
}

// Türkçe: %35 dört, %45 beş, %20 altı harf.
// Each daily game is either a 5- or a 6-letter word (decided by the day, so
// everyone gets the same puzzle). Games started before this change keep 5.
function bgSlotLength(n, slot) {
  const p = bgPack();
  if (p) return p.lens[((((n + 31) * 2246822519) ^ ((slot + 1) * 3266489917)) >>> 0) % p.lens.length];
  if (!bgWordEn() && typeof TDK_WORDS4 !== 'undefined') {
    const h = ((((n + 31) * 2246822519) ^ ((slot + 1) * 3266489917)) >>> 0) % 20;
    return h < 7 ? 4 : h < 16 ? 5 : 6;
  }
  if (typeof bgWords6() === 'undefined') return 5;
  return ((((n + 31) * 2246822519) ^ ((slot + 1) * 3266489917)) >>> 0) % 2 === 0 ? 6 : 5;
}

function bgWordIndex6(n, slot) {
  const len = bgWords6().length;
  const first = (((n + 101) * 2654435761) >>> 0) % len;
  if (slot === 0) return first;
  const second = (((n + 15485) * 48271) >>> 0) % len;
  return second === first ? (first + 1) % len : second;
}

// v2: liste sabit adımla dolaşılır; bütün kelimeler çıkmadan hiçbiri tekrar etmez.
// Eski sırayla (v yok) başlamış oyunlar kendi kelimesiyle biter.
function bgWordForDay(n, slot, length, v) {
  if (v === 2) {
    const pk = bgPack();
    const list = pk ? (pk.words[length] || pk.words[pk.lens[0]]) : length === 4 && !bgWordEn() ? TDK_WORDS4 : ((length || 5) === 6 && typeof bgWords6() !== 'undefined' ? bgWords6() : bgWords5());
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    let step = Math.max(1, Math.floor(list.length * 0.618));
    while (gcd(step, list.length) !== 1) step++;
    return list[((n * 2 + slot) * step) % list.length];
  }
  const p = bgPack();
  if (p) {
    const list = p.words[length] || p.words[p.lens[0]];
    const first = (((n + length * 97) * 2654435761) >>> 0) % list.length;
    if (slot === 0) return list[first];
    const second = (((n + 7919 + length) * 40503) >>> 0) % list.length;
    return list[second === first ? (first + 1) % list.length : second];
  }
  if ((length || 5) === 6 && typeof bgWords6() !== 'undefined') return bgWords6()[bgWordIndex6(n, slot)];
  return bgWords5()[bgWordIndex(n, slot)];
}

function bgValidWord(word) {
  const p = bgPack();
  if (p) {
    const w = word.toLocaleLowerCase(p.locale), n = [...w].length;
    p._sets = p._sets || {};
    if (!p._sets[n]) p._sets[n] = new Set((p.valid[n] || '').split(' '));
    return p._sets[n].has(w);
  }
  if (bgWordEn()) {
    const e = word.toLowerCase();
    if (e.length === 6) return typeof EN_VALID6 !== 'undefined' && EN_VALID6.has(e);
    return EN_VALID.has(e);
  }
  const w = word.toLocaleLowerCase('tr-TR');
  const n = [...w].length;
  if (n === 4) return typeof TDK_VALID4 !== 'undefined' && TDK_VALID4.has(w);
  if (n === 6) return typeof TDK_VALID6 !== 'undefined' && TDK_VALID6.has(w);
  return TDK_VALID.has(w);
}

function bgScoreGuess(guess, answer) {
  const g = [...guess], a = [...answer], res = Array(a.length).fill('miss'), left = {};
  a.forEach((ch, i) => { if (g[i] === ch) res[i] = 'hit'; else left[ch] = (left[ch] || 0) + 1; });
  g.forEach((ch, i) => { if (res[i] !== 'hit' && left[ch] > 0) { res[i] = 'near'; left[ch]--; } });
  return res;
}

const BG_TILE_CLS = {
  hit: 'bg-sage-600 border-sage-400 text-white',
  near: 'bg-amber-600 border-amber-400 text-white',
  miss: 'bg-warm-800 border-warm-700 text-warm-400',
  typed: 'bg-warm-900 border-warm-300 text-warm-50',
  empty: 'bg-warm-900/60 border-warm-800 text-warm-50'
};
const BG_KEY_CLS = {
  hit: 'bg-sage-600 text-white',
  near: 'bg-amber-600 text-white',
  miss: 'bg-warm-950 text-warm-600',
  none: 'bg-warm-700 text-warm-50'
};

function bgWordleGameCard(gameIdx, st) {
  const g = st.games[gameIdx];
  const [word, meaning] = bgWordForDay(st.day, gameIdx, g.len || 5, g.v);
  const answer = bgUpperW(word);
  const src = bgPack() ? '📖' : (bgWordEn() ? 'WordNet' : 'TDK');
  return `<div class="text-sm font-extrabold ${g.won ? 'text-sage-300' : 'text-rose-300'}">${g.won ? `🎉 ${g.guesses.length}/6 denemede buldun: ` : 'Kelime: '}<span class="text-amber-300">${answer}</span></div>
    <div id="bgWordleMeaning" class="mt-1 text-[11px] text-warm-200">${meaning ? `<b>${src}${bgPack() ? '' : ':'}</b> <span${bgPack() ? ' data-no-i18n dir="auto"' : ''}>${meaning}</span>` : ''}</div>`;
}

// Listede anlamı olmayan kelimeyi internet varsa TDK'dan alır, bir kez alınanı saklar.
function bgWordleFillMeaning(word, meaning) {
  if (meaning || bgWordEn() || bgPack()) return;
  const cache = bgLoad('bg_wordle_meanings_v1', {});
  const show = text => {
    const el = document.getElementById('bgWordleMeaning');
    if (el && text) el.innerHTML = '<b>TDK:</b> ' + escapeHtml(text);
  };
  if (cache[word]) { show(cache[word]); return; }
  fetch('https://sozluk.gov.tr/gts?ara=' + encodeURIComponent(word))
    .then(r => r.json())
    .then(data => {
      const entry = Array.isArray(data) ? data.find(d => d.ozel_mi !== '1') : null;
      const text = entry && entry.anlamlarListe && entry.anlamlarListe[0] ? entry.anlamlarListe[0].anlam : '';
      if (!text) return;
      cache[word] = text;
      bgSave('bg_wordle_meanings_v1', cache);
      show(text);
    })
    .catch(() => {});
}

const BG_WORDLE_HINTS = 2;        // per word
const BG_WORDLE_HINT_GEMS = 2;
function startWordleGame(area) {
  const day = bgTodayNum();
  let st = bgLoad(bgWordleKey('bg_wordle_day_v2'), null);
  // Eski sürümde (v yok) başlamış Türkçe gün yeni kelime listesiyle uyuşmaz: baştan başlar.
  if (!st || st.day !== day || (!bgPack() && !bgWordEn() && st.games.some(g => !g.v))) st = { day, games: [] };
  const stats = bgLoad(bgWordleKey('bg_wordle_stats_v1'), { played: 0, won: 0, streak: 0, best: 0, lastWin: null, dist: [0, 0, 0, 0, 0, 0] });
  let typing = '';
  let showingResult = false;

  const ui = bgFrame(area);

  // Devam eden oyun varsa onun numarası, yoksa sıradaki oyunun numarası.
  function currentIdx() {
    const open = st.games.findIndex(g => !g.done);
    return open >= 0 ? open : st.games.length;
  }

  function studyNeeded(idx) {
    return (idx + 1) * BG_WORDLE_MIN_PER_GAME;
  }

  function isUnlocked(idx) {
    if (st.games[idx]) return true;
    if (typeof testerFreePlay === 'function' && testerFreePlay()) return true;
    return (typeof ecoStudyMinutesToday === 'function' ? ecoStudyMinutesToday() : 0) >= studyNeeded(idx);
  }

  // Letter count of game idx: fixed when the game is created.
  function lenFor(idx) {
    const g = st.games[idx];
    return g ? (g.len || 5) : bgSlotLength(day, idx);
  }

  function answerFor(idx) {
    return bgUpperW(bgWordForDay(day, idx, lenFor(idx), st.games[idx] ? st.games[idx].v : 2)[0]);
  }

  function finish(idx, won) {
    const g = st.games[idx];
    g.done = true; g.won = won;
    stats.played++;
    if (won) {
      stats.won++;
      if (stats.lastWin !== day) stats.streak = stats.lastWin === day - 1 ? stats.streak + 1 : 1;
      stats.best = Math.max(stats.best, stats.streak);
      stats.lastWin = day;
      stats.dist[g.guesses.length - 1]++;
      bgReport('win', 'wordle');
      bgReport('daily_word_win', 'wordle', { tries: g.guesses.length });
      bgBeep(660, 0.12); bgLater(() => bgBeep(880, 0.2), 130);
    } else {
      // Günün ikinci kelimesi seriyi hâlâ kurtarabilir; seri ancak o da kaçarsa biter.
      if (stats.lastWin !== day && idx + 1 >= BG_WORDLE_GAMES_PER_DAY) stats.streak = 0;
      bgBeep(220, 0.3, 'triangle');
    }
    bgSave(bgWordleKey('bg_wordle_stats_v1'), stats);
    showingResult = true;
  }

  function submit() {
    const idx = currentIdx();
    const g = st.games[idx];
    if (!g || g.done) return;
    const L = lenFor(idx);
    if ([...typing].length !== L) { bgToast(area, 'Kelime ' + L + ' harfli olmalı'); return; }
    if (!bgValidWord(typing)) { bgToast(area, 'Bu kelime sözlükte yok'); return; }
    g.guesses.push(typing);
    typing = '';
    if (g.guesses[g.guesses.length - 1] === answerFor(idx)) finish(idx, true);
    else if (g.guesses.length >= 6) finish(idx, false);
    bgSave(bgWordleKey('bg_wordle_day_v2'), st);
    render();
  }

  function press(k) {
    const idx = currentIdx();
    const g = st.games[idx];
    if (!g || g.done) return;
    if (k === 'ENTER') return submit();
    if (k === 'DEL') { typing = [...typing].slice(0, -1).join(''); render(); return; }
    if (k === 'MOD') { typing = bgKanaCycle(typing); render(); return; }
    if ([...typing].length < lenFor(idx)) { typing += k; bgBeep(520, 0.04, 'square', 0.03); render(); }
  }

  function keyStates(g, answer) {
    const rank = { miss: 1, near: 2, hit: 3 }, m = {};
    g.guesses.forEach(w => bgScoreGuess(w, answer).forEach((r, i) => {
      const ch = [...w][i];
      if (!m[ch] || rank[r] > rank[m[ch]]) m[ch] = r;
    }));
    return m;
  }

  // ---- İpucu: elmasla ya da reklamla, oyun başına en fazla BG_WORDLE_HINTS
  function hintCandidates(g, answer) {
    const known = new Set(g.hints || []);
    g.guesses.forEach(w => bgScoreGuess(w, answer).forEach((r, i) => { if (r === 'hit') known.add(i); }));
    return [...answer].map((_, i) => i).filter(i => !known.has(i));
  }
  function giveHint() {
    const idx = currentIdx(), g = st.games[idx];
    if (!g || g.done) return;
    const answer = answerFor(idx);
    const c = hintCandidates(g, answer);
    if (!c.length) return;
    const pos = c[Math.floor(Math.random() * c.length)];
    g.hints = (g.hints || []).concat(pos);
    bgSave(bgWordleKey('bg_wordle_day_v2'), st);
    bgBeep(880, 0.08, 'triangle', 0.05);
    bgToast(area, '💡 ' + (pos + 1) + '. harf: ' + [...answer][pos]);
    render();
  }
  function openHintSheet() {
    const idx = currentIdx(), g = st.games[idx];
    if (!g || g.done) return;
    if ((g.hints || []).length >= BG_WORDLE_HINTS) { bgToast(area, 'Bu kelime için ipucu hakkın bitti'); return; }
    if (!hintCandidates(g, answerFor(idx)).length) { bgToast(area, 'Bütün harflerin yerini zaten biliyorsun'); return; }
        const gems = typeof userGems !== 'undefined' ? userGems : 0;
    const body = appSheet('sheetWordleHint', '💡 İpucu Al');
    body.innerHTML = `<div class="flex flex-col gap-3 py-2 text-center">
      <div class="text-4xl">💡</div>
      <p class="text-xs text-warm-300 leading-relaxed">İpucu, gizli kelimedeki bir harfi doğru yeriyle gösterir. Bu kelimede ${BG_WORDLE_HINTS - (g.hints || []).length} ipucu hakkın kaldı.</p>
      <button type="button" id="bgHintGems" class="${UI_BTN_ACCENT}">💎 ${BG_WORDLE_HINT_GEMS} elmasla al <span class="opacity-75">(sende ${gems})</span></button>
      <button type="button" id="bgHintAd" class="${UI_BTN_PRIMARY}">📺 Reklam izle, ücretsiz al</button>
    </div>`;
    document.getElementById('bgHintGems').onclick = () => {
      if (typeof userGems === 'undefined' || userGems < BG_WORDLE_HINT_GEMS) { appToast('Yeterli elmasın yok 💎'); return; }
      userGems -= BG_WORDLE_HINT_GEMS;
      if (typeof updateCoinDisplays === 'function') updateCoinDisplays();
      closeAppSheet('sheetWordleHint');
      giveHint();
    };
    document.getElementById('bgHintAd').onclick = () => {
      closeAppSheet('sheetWordleHint');
      AD_SERVICE.showRewarded('hint').then(res => {
        if (res && res.rewarded) giveHint();
        else if (!(res && res.silent)) bgToast(area, 'Reklam tamamlanmadı, ipucu verilmedi');
      });
    };
  }
  function hintBarHtml(g, answer) {
    const hintsUsed = (g.hints || []).length;
    return `<div class="flex items-center gap-2 mb-0.5">
      <div class="flex-1 min-w-0 truncate text-[11px] text-warm-400">${hintsUsed ? '💡 ' + g.hints.map(p => (p + 1) + '. harf: <b class="text-amber-300">' + [...answer][p] + '</b>').join(' • ') : ''}</div>
      <button type="button" id="bgWordleHint" class="shrink-0 px-3 h-9 rounded-xl bg-amber-500 text-warm-950 text-xs font-extrabold active:scale-95 transition ${hintsUsed >= BG_WORDLE_HINTS ? 'opacity-50' : ''}">💡 İpucu ${hintsUsed}/${BG_WORDLE_HINTS}</button>
    </div>`;
  }
  function msToMidnight() {
    const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const s = Math.max(0, Math.floor((t - n) / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':');
  }

  function statsHtml() {
    const winPct = stats.played ? Math.round(stats.won / stats.played * 100) : 0;
    return `<div class="mt-2 grid grid-cols-4 gap-1 text-[10px] text-warm-300">
      <div><div class="text-base font-extrabold text-warm-50">${stats.played}</div>Oynanan</div>
      <div><div class="text-base font-extrabold text-warm-50">%${winPct}</div>Kazanma</div>
      <div><div class="text-base font-extrabold text-warm-50">${stats.streak}</div>Seri</div>
      <div><div class="text-base font-extrabold text-warm-50">${stats.best}</div>En İyi</div>
    </div>`;
  }

  function drawBoard(g, answer) {
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const L = [...answer].length;
    const gap = L > 5 ? 5 : 6;
    const tile = Math.max(26, Math.floor(Math.min((bw - gap * (L - 1)) / L, (bh - gap * 5) / 6, 60)));
    let rows = '';
    for (let r = 0; r < 6; r++) {
      const w = g.guesses[r];
      const letters = w ? [...w] : (r === g.guesses.length && !g.done ? [...typing] : []);
      const res = w ? bgScoreGuess(w, answer) : null;
      let cells = '';
      const hintRow = !w && r === g.guesses.length && !g.done;
      for (let c = 0; c < L; c++) {
        let ch = letters[c] || '';
        const cls = res ? BG_TILE_CLS[res[c]] : (ch ? BG_TILE_CLS.typed : BG_TILE_CLS.empty);
        let extra = '';
        // A bought hint shows its letter faintly until the player types there.
        if (hintRow && !ch && (g.hints || []).includes(c)) { ch = [...answer][c]; extra = 'opacity:.45;color:#fcd34d;'; }
        cells += `<div class="flex items-center justify-center rounded-lg border-2 font-extrabold ${cls}" style="width:${tile}px;height:${tile}px;font-size:${Math.round(tile * 0.5)}px;${extra}">${ch}</div>`;
      }
      rows += `<div class="flex" style="gap:${gap}px;${bgPack() && bgPack().rtl ? 'flex-direction:row-reverse;' : ''}">${cells}</div>`;
    }
    ui.board.innerHTML = `<div class="flex flex-col" style="gap:${gap}px">${rows}</div>`;
  }

  function nextGameLine(next) {
    if (next >= BG_WORDLE_GAMES_PER_DAY) {
      return `<div class="mt-2 text-[11px] text-warm-300">Yeni kelimelere kalan: <b id="bgWordleCountdown" class="font-mono-timer text-amber-300">${msToMidnight()}</b></div>`;
    }
    if (isUnlocked(next)) {
      return `<button type="button" id="bgWordleNext" class="mt-2 w-full py-2 rounded-xl bg-terracotta-600 text-white text-xs font-extrabold">${next + 1}. Oyuna Geç</button>`;
    }
    const left = studyNeeded(next) - ecoStudyMinutesToday();
    return `<div class="mt-2 text-[11px] text-warm-300">${next + 1}. oyun için <b class="text-amber-300">${left} dk</b> daha çalışmalısın.</div>`;
  }

  function render() {
    const idx = currentIdx();
    ui.info.innerHTML = `<span class="text-warm-300">Bugün ${Math.min(st.games.filter(g => g.done).length, BG_WORDLE_GAMES_PER_DAY)}/${BG_WORDLE_GAMES_PER_DAY} oyun • ${idx < BG_WORDLE_GAMES_PER_DAY ? `<b class="text-amber-300">${lenFor(idx)} harfli</b> • ` : ''}🟩 doğru yer • 🟧 başka yerde</span>`;

    // Son biten oyunun sonucu, ya da iki hak da bittiyse özet.
    const allDone = idx >= BG_WORDLE_GAMES_PER_DAY;
    if ((showingResult || allDone) && st.games.length) {
      const lastIdx = st.games.length - 1;
      drawBoard(st.games[lastIdx], answerFor(lastIdx));
      ui.ctrl.innerHTML = `<div class="rounded-2xl bg-warm-900 border border-warm-700 p-3 text-center">
        ${bgWordleGameCard(lastIdx, st)}${statsHtml()}${nextGameLine(lastIdx + 1)}</div>`;
      bgWordleFillMeaning(...bgWordForDay(day, lastIdx, lenFor(lastIdx), st.games[lastIdx].v));
      const nx = document.getElementById('bgWordleNext');
      if (nx) nx.onclick = () => { showingResult = false; render(); };
      return;
    }

    if (!isUnlocked(idx)) {
      const studied = ecoStudyMinutesToday();
      const need = studyNeeded(idx);
      ui.board.innerHTML = `<div class="w-full max-w-xs rounded-2xl bg-warm-900 border border-warm-700 p-4 text-center">
        <div class="text-3xl mb-1">🔒</div>
        <div class="text-sm font-extrabold text-white">${idx + 1}. oyun kilitli</div>
        <div class="text-[12px] text-warm-300 mt-1">Bugün en az <b class="text-amber-300">${need} dk</b> çalışmalısın.</div>
        <div class="mt-3 h-2 rounded-full bg-warm-800 overflow-hidden"><div class="h-full bg-sage-500" style="width:${Math.min(100, studied / need * 100)}%"></div></div>
        <div class="text-[11px] text-warm-400 mt-1">${studied} / ${need} dk</div>
      </div>`;
      ui.ctrl.innerHTML = '';
      return;
    }

    if (!st.games[idx]) {
      st.games[idx] = { guesses: [], done: false, won: false, len: bgSlotLength(day, idx), v: 2 };
      bgSave(bgWordleKey('bg_wordle_day_v2'), st);
    }
    const g = st.games[idx];
    const answer = answerFor(idx);
    drawBoard(g, answer);

    const ks = keyStates(g, answer);
    const pack = bgPack();
    if (pack && pack.input === 'ime') {
      // Chinese: idioms are typed with the phone's own keyboard (pinyin etc.).
      ui.ctrl.innerHTML = `<div class="flex flex-col gap-1.5">${hintBarHtml(g, answer)}
        <div class="flex gap-1.5"><input id="bgZhInput" type="text" maxlength="4" lang="zh" autocomplete="off" value="${escapeHtml(typing)}" placeholder="四字成语"
          class="flex-1 min-w-0 h-12 rounded-xl bg-warm-900 border-2 border-warm-700 text-center text-2xl font-extrabold text-warm-50 tracking-[0.3em]" />
        <button type="button" id="bgZhGo" class="w-16 h-12 rounded-xl bg-terracotta-600 text-white text-lg font-extrabold">✓</button></div></div>`;
      const inp = document.getElementById('bgZhInput');
      inp.oninput = () => { typing = [...inp.value.replace(/[^\u4e00-\u9fff]/g, '')].slice(0, lenFor(idx)).join(''); drawBoard(g, answer); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
      document.getElementById('bgZhGo').onclick = submit;
      const hb2 = document.getElementById('bgWordleHint'); if (hb2) hb2.onclick = openHintSheet;
      return;
    }
    const rowsK = pack ? pack.keys : bgWordEn() ? [BG_EN_KEYS[0], BG_EN_KEYS[1], ['ENTER', ...BG_EN_KEYS[2], 'DEL']] : [
      ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
      ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'DEL']
    ];
    const hintBar = hintBarHtml(g, answer);
    ui.ctrl.innerHTML = `<div class="flex flex-col gap-1.5">${hintBar}${rowsK.map(row => `
      <div class="flex gap-1">${row.map(k => {
        const wide = k === 'ENTER' || k === 'DEL';
        const label = k === 'ENTER' ? '✓' : (k === 'DEL' ? '⌫' : (k === 'MOD' ? '゛゜小' : k));
        const cls = wide ? 'bg-terracotta-600 text-white' : BG_KEY_CLS[ks[k] || 'none'];
        return `<button type="button" data-k="${k}" class="${wide ? 'flex-[1.5]' : 'flex-1'} h-11 rounded-lg text-sm font-extrabold active:scale-95 transition ${cls}">${label}</button>`;
      }).join('')}</div>`).join('')}</div>`;
    ui.ctrl.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => press(b.dataset.k); });
    const hb = document.getElementById('bgWordleHint'); if (hb) hb.onclick = openHintSheet;
  }

  bgOn(window, 'keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return; // Chinese text box handles itself
    const pk = bgPack();
    if (pk && e.key.length === 1 && e.key !== ' ') {
      const k = e.key.toLocaleUpperCase(pk.locale);
      if (pk.keys && pk.keys.some(r => r.includes(k))) press(k);
      return;
    }
    if (e.key === 'Enter') press('ENTER');
    else if (e.key === 'Backspace') press('DEL');
    else if (bgWordEn()) {
      if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toUpperCase());
    }
    else if (/^[a-zA-ZçğıöşüÇĞİÖŞÜ]$/.test(e.key)) {
      const k = bgUpperTR(e.key);
      if ('ERTYUIOPĞÜASDFGHJKLŞİZCVBNMÖÇ'.includes(k)) press(k);
    }
  });
  bgEvery(() => { const el = document.getElementById('bgWordleCountdown'); if (el) el.textContent = msToMidnight(); }, 1000);
  render();
  return { resize: render };
}

// =========================================================================
// 2. PİKSEL YILAN
// =========================================================================
function startSnakeGame(area) {
  const ui = bgFrame(area);
  const COLS = 15;
  let rows = 20, cell = 16;
  let snake, dir, queue, food, score, alive, started, speed, tickH = null;
  const MAPS = [
    { id: 'classic', name: 'Klasik', wall: () => false },
    { id: 'blocks', name: 'Kutular', wall: (x, y) => (x === 3 || x === 4 || x === 10 || x === 11) && (y === 3 || y === 4 || y === rows - 4 || y === rows - 5) },
    { id: 'walls', name: 'Duvarlar', wall: (x, y) => x > 2 && x < 12 && (y === Math.floor(rows / 4) || y === rows - 1 - Math.floor(rows / 4)) },
    { id: 'maze', name: 'Labirent', wall: (x, y) => {
      const my = Math.floor(rows / 2), cx = Math.min(x, COLS - 1 - x), cy = Math.min(y, rows - 1 - y);
      return (x === 7 && Math.abs(y - my) > 2 && cy > 1) || (cy === 2 && cx >= 2 && cx <= 4) || (cx === 2 && cy >= 2 && cy <= 4);
    } },
    { id: 'endless', name: 'Sonsuz', wrap: true, wall: () => false }
  ];
  let map = MAPS.find(m => m.id === bgLoad('bg_snake_map_v1', 'classic')) || MAPS[0];
  const bestKey = () => map.id === 'classic' ? 'bg_snake_best_v1' : 'bg_snake_best_' + map.id + '_v1';
  let best = bgLoad(bestKey(), 0);
  const canvas = document.createElement('canvas');
  canvas.className = 'rounded-xl border-2 border-warm-700';
  canvas.style.touchAction = 'none';
  ui.board.appendChild(canvas);
  let ctx;

  ui.ctrl.innerHTML = `
    <div data-r="maps" class="grid gap-1 mb-2" style="grid-template-columns:repeat(5,minmax(0,1fr))"></div>
    <div class="grid grid-cols-4 gap-2">
      <button type="button" data-d="left" class="h-12 rounded-xl bg-warm-800 active:bg-terracotta-600 text-xl font-extrabold text-warm-50">◀</button>
      <button type="button" data-d="up" class="h-12 rounded-xl bg-warm-800 active:bg-terracotta-600 text-xl font-extrabold text-warm-50">▲</button>
      <button type="button" data-d="down" class="h-12 rounded-xl bg-warm-800 active:bg-terracotta-600 text-xl font-extrabold text-warm-50">▼</button>
      <button type="button" data-d="right" class="h-12 rounded-xl bg-warm-800 active:bg-terracotta-600 text-xl font-extrabold text-warm-50">▶</button>
    </div>`;
  ui.ctrl.querySelectorAll('[data-d]').forEach(b => {
    bgOn(b, 'pointerdown', e => { e.preventDefault(); turn(b.dataset.d); });
  });

  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // Harita yalnızca tur başlamadan değişir.
  function renderMaps() {
    const box = ui.ctrl.querySelector('[data-r="maps"]');
    const locked = started || !alive || score > 0;
    box.style.opacity = locked ? '.4' : '';
    box.innerHTML = MAPS.map(m => `<button type="button" data-map="${m.id}" class="h-8 rounded-lg text-[11px] font-extrabold truncate ${m === map ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-300'}">${m.name}</button>`).join('');
    box.querySelectorAll('[data-map]').forEach(b => { b.onclick = () => {
      if (started || !alive || score > 0) return;
      map = MAPS.find(m => m.id === b.dataset.map);
      bgSave('bg_snake_map_v1', map.id);
      best = bgLoad(bestKey(), 0);
      reset();
    }; });
  }

  function layout() {
    const bw = ui.board.clientWidth - 4, bh = ui.board.clientHeight - 4;
    // Grid height can only change before the first move (it would break a running game).
    let needReset = !snake;
    if (!started && !score) {
      const r = Math.max(12, Math.min(24, Math.floor(bh / Math.max(10, Math.floor(bw / COLS)))));
      if (r !== rows) { rows = r; needReset = true; }
    }
    cell = Math.max(8, Math.floor(Math.min(bw / COLS, bh / rows)));
    ctx = bgFitCanvas(canvas, COLS * cell, rows * cell);
    if (needReset) reset(); else draw();
  }

  function reset() {
    const my = Math.floor(rows / 2);
    snake = [[5, my], [4, my], [3, my]];
    dir = 'right'; queue = [];
    score = 0; alive = true; started = false; speed = 160;
    placeFood();
    updateInfo();
    renderMaps();
    draw();
  }

  function placeFood() {
    do { food = [Math.floor(Math.random() * COLS), Math.floor(Math.random() * rows)]; }
    while (map.wall(food[0], food[1]) || snake.some(s => s[0] === food[0] && s[1] === food[1]));
  }

  function updateInfo() {
    ui.info.innerHTML = bgPill('🍎 Skor', score) + bgPill('🏆 Rekor', best) + `<span class="text-warm-400">Kaydır veya okları kullan</span>`;
  }

  function turn(d) {
    if (!alive) return;
    const last = queue.length ? queue[queue.length - 1] : dir;
    const [lx, ly] = DIRS[last], [nx, ny] = DIRS[d];
    if (lx === -nx && ly === -ny) return;
    if (d === last) { if (!started) start(); return; }
    if (queue.length < 3) queue.push(d);
    if (!started) start();
  }

  function start() {
    started = true;
    renderMaps();
    schedule();
  }

  function schedule() {
    if (tickH) clearTimeout(tickH);
    tickH = bgLater(step, speed);
  }

  // Kuyruğun ucu bu adımda boşalır (yem yenmiyorsa); oraya girmek çarpma değildir.
  function hitsSelf(head) {
    const eats = head[0] === food[0] && head[1] === food[1];
    return snake.some((s, i) => (eats || i < snake.length - 1) && s[0] === head[0] && s[1] === head[1]);
  }

  function step() {
    if (!alive) return;
    if (queue.length) dir = queue.shift();
    const [dx, dy] = DIRS[dir];
    const head = [snake[0][0] + dx, snake[0][1] + dy];
    if (map.wrap) { head[0] = (head[0] + COLS) % COLS; head[1] = (head[1] + rows) % rows; }
    if (map.wall(head[0], head[1]) || head[0] < 0 || head[1] < 0 || head[0] >= COLS || head[1] >= rows || hitsSelf(head)) {
      alive = false;
      bgBeep(160, 0.35, 'sawtooth', 0.06);
      draw();
      // Revive: the snake stays where it was; a swipe in a safe direction resumes.
      bgOfferRevive(ui.board, () => { alive = true; started = false; queue = []; draw(); }, () => {
        if (score > best) { best = score; bgSave(bestKey(), best); }
        bgReport('score', 'snake', { score, map: map.id });
        updateInfo(); draw();
        bgBanner(ui.board, '💥 Oyun Bitti', `Skorun: <b class="text-amber-300">${score}</b> • Rekor: ${best}`, '🔄 Tekrar Oyna', reset);
      });
      return;
    }
    snake.unshift(head);
    if (head[0] === food[0] && head[1] === food[1]) {
      score++; bgBeep(740, 0.07, 'square', 0.05);
      speed = Math.max(80, speed - 4);
      placeFood(); updateInfo();
    } else snake.pop();
    draw();
    schedule();
  }

  function draw() {
    if (!ctx || !snake) return;
    const W = COLS * cell, H = rows * cell;
    for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#241d18' : '#2A2420';
      ctx.fillRect(x * cell, y * cell, cell, cell);
      if (map.wall(x, y)) {
        ctx.fillStyle = '#7a5236'; ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.fillStyle = '#a8714a'; ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, Math.max(2, Math.round(cell / 4)));
        ctx.fillStyle = '#4d301a'; ctx.fillRect(x * cell, (y + 1) * cell - 2, cell, 2);
      }
    }
    // Pixel apple
    const fx = food[0] * cell, fy = food[1] * cell, p = cell / 8;
    ctx.fillStyle = '#C2703D'; ctx.fillRect(fx + p, fy + 2 * p, 6 * p, 5 * p); ctx.fillRect(fx + 2 * p, fy + 7 * p, 4 * p, p);
    ctx.fillStyle = '#EBC4A8'; ctx.fillRect(fx + 2 * p, fy + 3 * p, p, p);
    ctx.fillStyle = '#7A9169'; ctx.fillRect(fx + 4 * p, fy, p, 2 * p); ctx.fillRect(fx + 5 * p, fy + p, 2 * p, p);
    snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? '#BFD0AC' : (i % 2 ? '#9AB683' : '#8aa775');
      ctx.fillRect(s[0] * cell + 1, s[1] * cell + 1, cell - 2, cell - 2);
    });
    const [hx, hy] = snake[0], [dx, dy] = DIRS[dir];
    ctx.fillStyle = '#1C1712';
    const ex = hx * cell + cell / 2 + dx * cell * 0.15, ey = hy * cell + cell / 2 + dy * cell * 0.15;
    const ox = dy !== 0 ? cell * 0.22 : 0, oy = dx !== 0 ? cell * 0.22 : 0;
    const es = Math.max(2, Math.round(cell / 6));
    ctx.fillRect(Math.round(ex - ox - es / 2), Math.round(ey - oy - es / 2), es, es);
    ctx.fillRect(Math.round(ex + ox - es / 2), Math.round(ey + oy - es / 2), es, es);
    if (!started && alive) {
      ctx.fillStyle = 'rgba(28,23,18,0.7)'; ctx.fillRect(0, H / 2 - 18, W, 36);
      ctx.fillStyle = '#FBBF24'; ctx.font = `bold ${Math.max(11, Math.round(cell * 0.75))}px Inter, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tr('Başlamak için bir yöne kaydır'), W / 2, H / 2);
    }
  }

  bgSwipe(canvas, turn);
  bgSwipe(ui.board, turn);
  bgOn(window, 'keydown', e => {
    const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    if (m[e.key]) { e.preventDefault(); turn(m[e.key]); }
  });

  layout();
  return { resize: layout };
}

// =========================================================================
// 3. MAYIN TARLASI
// =========================================================================
function startMinesGame(area) {
  const ui = bgFrame(area);
  const C = 8, R = 10, M = 12;
  let grid, firstTap, over, flagMode = false, seconds = 0, timerH = null, revealedCount;
  const NUM_CLS = ['', 'text-sky-300', 'text-sage-300', 'text-rose-300', 'text-amber-300', 'text-dusty-300', 'text-terracotta-300', 'text-warm-50', 'text-warm-400'];

  function reset() {
    grid = Array.from({ length: R }, () => Array.from({ length: C }, () => ({ mine: false, open: false, flag: false, n: 0 })));
    firstTap = true; over = false; seconds = 0; revealedCount = 0;
    if (timerH) { clearInterval(timerH); timerH = null; }
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function plant(sx, sy) {
    let placed = 0;
    while (placed < M) {
      const x = Math.floor(Math.random() * C), y = Math.floor(Math.random() * R);
      if (grid[y][x].mine || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue;
      grid[y][x].mine = true; placed++;
    }
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) grid[y][x].n = neighbors(x, y).filter(([a, b]) => grid[b][a].mine).length;
  }

  // Tahta yalnızca mantıkla (tahminsiz) bitirilebiliyor mu? Tek hücre ve iki sayıyı
  // karşılaştırma kuralları + kalan mayın sayısı; insanın kullandığı çıkarımlar.
  function solvable(sx, sy) {
    const st = Array(C * R).fill(0), id = (x, y) => y * C + x; // 0 kapalı, 1 açık, 2 mayın
    let closed = C * R;
    const reveal = (x, y) => {
      if (st[id(x, y)]) return;
      st[id(x, y)] = 1; closed--;
      if (!grid[y][x].n) neighbors(x, y).forEach(([a, b]) => reveal(a, b));
    };
    reveal(sx, sy);
    for (;;) {
      if (closed === M) return true;
      let moved = false;
      const cons = [];
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        if (st[id(x, y)] !== 1 || !grid[y][x].n) continue;
        const nb = neighbors(x, y), un = nb.filter(([a, b]) => !st[id(a, b)]).map(([a, b]) => id(a, b));
        if (un.length) cons.push({ s: new Set(un), n: grid[y][x].n - nb.filter(([a, b]) => st[id(a, b)] === 2).length });
      }
      const mines = st.filter(v => v === 2).length, un = [];
      st.forEach((v, i) => { if (!v) un.push(i); });
      cons.push({ s: new Set(un), n: M - mines });
      const extra = [];
      for (const p of cons) for (const q of cons) {
        if (p !== q && p.s.size < q.s.size && [...p.s].every(i => q.s.has(i))) extra.push({ s: new Set([...q.s].filter(i => !p.s.has(i))), n: q.n - p.n });
      }
      for (const k of cons.concat(extra)) {
        if (k.n === 0) k.s.forEach(i => { if (!st[i]) { reveal(i % C, Math.floor(i / C)); moved = true; } });
        else if (k.n === k.s.size) k.s.forEach(i => { if (!st[i]) { st[i] = 2; moved = true; } });
      }
      if (!moved) return false;
    }
  }

  function neighbors(x, y) {
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const a = x + dx, b = y + dy;
      if (a >= 0 && b >= 0 && a < C && b < R) out.push([a, b]);
    }
    return out;
  }

  function open(x, y) {
    const c = grid[y][x];
    if (c.open || c.flag) return;
    c.open = true; revealedCount++;
    if (c.n === 0 && !c.mine) neighbors(x, y).forEach(([a, b]) => open(a, b));
  }

  function tap(x, y, forceFlag) {
    if (over) return;
    const c = grid[y][x];
    if (forceFlag || flagMode) {
      if (!c.open) { c.flag = !c.flag; bgBeep(600, 0.05, 'square', 0.03); render(); }
      return;
    }
    if (c.flag || c.open) return;
    if (firstTap) {
      // Tahmin gerektirmeyen bir tarla çıkana kadar yeniden diz.
      for (let k = 0; k < 400; k++) {
        grid.forEach(row => row.forEach(c2 => { c2.mine = false; }));
        plant(x, y);
        if (solvable(x, y)) break;
      }
      firstTap = false;
      timerH = bgEvery(() => { if (!over) { seconds++; const el = document.getElementById('bgMineTime'); if (el) el.textContent = seconds + ' sn'; } }, 1000);
    }
    if (c.mine) {
      over = true; c.boom = true; c.open = true;
      bgBeep(120, 0.4, 'sawtooth', 0.07);
      render();
      // Revive: that mine gets a flag and the game goes on.
      bgOfferRevive(ui.board, () => { c.boom = false; c.open = false; c.flag = true; over = false; render(); }, () => {
        bgReport('lose', 'mines');
        grid.forEach(row => row.forEach(k => { if (k.mine) k.open = true; }));
        render();
        bgBanner(ui.board, '💥 Mayına bastın!', `${seconds} saniye dayandın.`, '🔄 Yeni Oyun', reset);
      });
      return;
    }
    open(x, y); bgBeep(480, 0.04, 'triangle', 0.04);
    if (revealedCount === C * R - M) {
      over = true;
      const best = bgLoad('bg_mines_best_v1', null);
      if (!best || seconds < best) bgSave('bg_mines_best_v1', seconds);
      render();
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgReport('win', 'mines', { seconds });
      bgBanner(ui.board, '🎉 Tarlayı temizledin!', `Süre: <b class="text-amber-300">${seconds} sn</b>`, '🔄 Yeni Oyun', reset);
      return;
    }
    render();
  }

  function render() {
    const flags = grid.flat().filter(c => c.flag).length;
    const best = bgLoad('bg_mines_best_v1', null);
    ui.info.innerHTML = bgPill('💣 Kalan', M - flags) + bgPill('⏱️', seconds + ' sn', 'bgMineTime') + bgPill('🏆', best ? best + ' sn' : '—');
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight, gap = 3;
    const s = Math.max(24, Math.floor(Math.min((bw - gap * (C - 1)) / C, (bh - gap * (R - 1)) / R, 52)));
    let html = `<div class="grid" style="grid-template-columns:repeat(${C},${s}px);gap:${gap}px">`;
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      const c = grid[y][x];
      let cls, txt = '';
      if (!c.open) { cls = 'bg-warm-700 border-b-4 border-warm-800 active:bg-warm-600'; txt = c.flag ? '🚩' : ''; }
      else if (c.mine) { cls = c.boom ? 'bg-rose-700' : 'bg-warm-800'; txt = '💣'; }
      else { cls = 'bg-warm-900 border border-warm-800 ' + NUM_CLS[c.n]; txt = c.n || ''; }
      html += `<button type="button" data-x="${x}" data-y="${y}" class="rounded-md font-extrabold flex items-center justify-center ${cls}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.5)}px">${txt}</button>`;
    }
    html += '</div>';
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = html;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('button[data-x]').forEach(b => {
      const x = +b.dataset.x, y = +b.dataset.y;
      let lp = null, longDone = false;
      b.onpointerdown = () => { longDone = false; lp = setTimeout(() => { longDone = true; tap(x, y, true); if (navigator.vibrate) navigator.vibrate(25); }, 420); };
      b.onpointerup = b.onpointerleave = () => clearTimeout(lp);
      b.oncontextmenu = e => e.preventDefault();
      b.onclick = () => { if (!longDone) tap(x, y, false); };
    });
    ui.ctrl.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="bgMineFlagBtn" class="h-11 rounded-xl text-sm font-extrabold ${flagMode ? 'bg-amber-500 text-warm-950' : 'bg-warm-800 text-warm-100'}">🚩 Bayrak Modu: ${flagMode ? 'AÇIK' : 'Kapalı'}</button>
        <button type="button" id="bgMineNewBtn" class="h-11 rounded-xl bg-terracotta-600 text-white text-sm font-extrabold">🔄 Yeni Oyun</button>
      </div>
      <div class="text-center text-[10px] text-warm-400 mt-1">İpucu: Bayrak koymak için kareye basılı tut.</div>`;
    document.getElementById('bgMineFlagBtn').onclick = () => { flagMode = !flagMode; render(); };
    document.getElementById('bgMineNewBtn').onclick = reset;
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 4. PATİ HAFIZA — memory pairs with the app's pixel pets
// =========================================================================
function startMemoryGame(area) {
  const ui = bgFrame(area);
  const SPECIES = ['cat', 'dog', 'fox', 'panda', 'bunny', 'owl', 'penguin', 'dragon', 'hamster', 'turtle'];
  const EMOJI = { cat: '🐱', dog: '🐶', fox: '🦊', panda: '🐼', bunny: '🐰', owl: '🦉', penguin: '🐧', dragon: '🐲', hamster: '🐹', turtle: '🐢' };
  const COLS = 4, ROWS = 4;
  let cards, open, moves, matched, lock;

  function face(sp) {
    try {
      if (typeof generatePetSpriteDataUrl === 'function') {
        return `<img src="${generatePetSpriteDataUrl(sp, 'default', 0)}" alt="${sp}" class="w-[82%] h-[82%] object-contain pixelated" />`;
      }
    } catch (e) {}
    return `<span style="font-size:2em">${EMOJI[sp]}</span>`;
  }

  function reset() {
    const pick = SPECIES.slice().sort(() => Math.random() - 0.5).slice(0, (COLS * ROWS) / 2);
    cards = pick.concat(pick).sort(() => Math.random() - 0.5).map(sp => ({ sp, up: false, done: false }));
    open = []; moves = 0; matched = 0; lock = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function flip(i) {
    const c = cards[i];
    if (lock || c.up || c.done) return;
    c.up = true; open.push(i); bgBeep(520, 0.05, 'triangle', 0.04);
    if (open.length === 2) {
      moves++;
      const [a, b] = open;
      if (cards[a].sp === cards[b].sp) {
        cards[a].done = cards[b].done = true; open = []; matched++;
        bgBeep(780, 0.12);
        if (matched === cards.length / 2) {
          const best = bgLoad('bg_memory_best_v1', null);
          if (!best || moves < best) bgSave('bg_memory_best_v1', moves);
          render();
          bgReport('win', 'memory', { moves });
          bgBanner(ui.board, '🎉 Hepsini eşleştirdin!', `<b class="text-amber-300">${moves}</b> hamlede bitirdin.`, '🔄 Tekrar Oyna', reset);
          return;
        }
      } else {
        lock = true;
        bgLater(() => { cards[a].up = cards[b].up = false; open = []; lock = false; render(); }, 750);
      }
    }
    render();
  }

  function render() {
    const best = bgLoad('bg_memory_best_v1', null);
    ui.info.innerHTML = bgPill('🔁 Hamle', moves) + bgPill('✅ Çift', matched + '/' + cards.length / 2) + bgPill('🏆', best || '—');
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight, gap = 8;
    const s = Math.max(48, Math.floor(Math.min((bw - gap * (COLS - 1)) / COLS, (bh - gap * (ROWS - 1)) / ROWS, 110)));
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="grid" style="grid-template-columns:repeat(${COLS},${s}px);gap:${gap}px">${cards.map((c, i) => {
      const shown = c.up || c.done;
      const cls = c.done ? 'bg-sage-950 border-sage-500' : (shown ? 'bg-warm-800 border-amber-400' : 'bg-terracotta-700 border-terracotta-500 active:scale-95');
      const inner = shown ? face(c.sp) : `<span class="font-pixel text-terracotta-200" style="font-size:${Math.round(s * 0.28)}px">?</span>`;
      return `<button type="button" data-i="${i}" class="rounded-xl border-2 flex items-center justify-center transition ${cls}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.3)}px">${inner}</button>`;
    }).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => flip(+b.dataset.i); });
    ui.ctrl.innerHTML = `<button type="button" id="bgMemNew" class="w-full h-11 rounded-xl bg-terracotta-600 text-white text-sm font-extrabold">🔄 Kartları Karıştır</button>`;
    document.getElementById('bgMemNew').onclick = reset;
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 5. XOX vs AI
// =========================================================================
function startXoxGame(area) {
  const ui = bgFrame(area);
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  let board, turn, over, winLine, playerStarts = false;
  let diff = bgLoad('bg_xox_diff_v1', 'medium');
  const NEED = 3;                    // 1 bilet = 1 maç: 3 turu ilk alan kazanır
  let match = { w: 0, l: 0 }, matchOver = false, note = '';

  const winner = b => {
    for (const L of LINES) if (b[L[0]] && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) return { p: b[L[0]], line: L };
    return b.every(Boolean) ? { p: 'draw', line: [] } : null;
  };

  function minimax(b, me) {
    const w = winner(b);
    if (w) return { s: w.p === 'O' ? 10 : (w.p === 'X' ? -10 : 0) };
    let best = { s: me === 'O' ? -99 : 99, i: -1 };
    b.forEach((v, i) => {
      if (v) return;
      b[i] = me;
      const r = minimax(b, me === 'O' ? 'X' : 'O');
      b[i] = null;
      const s = r.s - Math.sign(r.s) * 0.1;
      if (me === 'O' ? s > best.s : s < best.s) best = { s, i };
    });
    return best;
  }

  function aiMove() {
    const empty = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    let i;
    const rnd = () => empty[Math.floor(Math.random() * empty.length)];
    const fin = p => empty.find(k => { board[k] = p; const w = winner(board); board[k] = null; return w && w.p === p; });
    if (empty.length === 9) i = rnd(); // boş tahtada tam arama telefonu yorar
    else if (diff === 'easy') i = Math.random() < 0.55 ? rnd() : minimax(board.slice(), 'O').i;
    else {
      // Usta: kazanan hamleyi kaçırmaz, ama bazen gözden kaçırdığı olur; yoksa hiç yenilmezdi.
      // Orta: kazancı ve tehdidi daha sık kaçırır, gerisini çoğunlukla rastgele oynar.
      const mid = diff === 'medium';
      if (!mid || Math.random() < 0.85) i = fin('O');
      if (i === undefined && Math.random() < (mid ? 0.7 : 0.9)) i = fin('X');
      if (i === undefined) i = Math.random() < (mid ? 0.25 : 0.6) ? minimax(board.slice(), 'O').i : rnd();
    }
    board[i] = 'O'; bgBeep(440, 0.06, 'triangle', 0.04);
    check();
    if (!over) turn = 'X';
    render();
  }

  function check() {
    const w = winner(board);
    if (!w) return;
    over = true; winLine = w.line;
    if (w.p === 'X') { match.w++; bgBeep(780, 0.15); note = 'Bu tur senin!'; }
    else if (w.p === 'O') { match.l++; bgBeep(200, 0.3, 'sawtooth', 0.05); note = 'Bu tur AI aldı'; }
    else note = 'Berabere, tur tekrar';
    if (match.w < NEED && match.l < NEED) { const at = board; bgLater(() => at === board && reset(), 1300); return; }
    matchOver = true;
    const won = match.w === NEED;
    bgReport(won ? 'win' : 'lose', 'xox', { diff });
    const at = board;
    bgLater(() => at === board && bgBanner(ui.board, won ? '🏆 Maçı kazandın!' : '🤖 Yapay zeka kazandı', `${match.w} – ${match.l}`, '▶ Yeni Maç', newMatch), 700);
  }

  function newMatch() { match = { w: 0, l: 0 }; matchOver = false; reset(); }

  function reset() {
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    board = Array(9).fill(null); over = false; winLine = []; note = '';
    playerStarts = !playerStarts;
    turn = playerStarts ? 'X' : 'O';
    render();
    if (turn === 'O') { const at = board; bgLater(() => at === board && aiMove(), 450); }
  }

  function play(i) {
    if (over || turn !== 'X' || board[i]) return;
    board[i] = 'X'; bgBeep(620, 0.06, 'triangle', 0.04);
    check();
    if (!over) { turn = 'O'; const at = board; bgLater(() => at === board && aiMove(), 380); }
    render();
  }

  function render() {
    const pips = n => '<span data-no-i18n>' + '●'.repeat(n) + '○'.repeat(NEED - n) + '</span>';
    ui.info.innerHTML = bgPill('Sen (X)', pips(match.w)) + bgPill('AI (O)', pips(match.l)) +
      `<span class="text-warm-300">${over ? note : (turn === 'X' ? 'Sıra sende' : 'AI düşünüyor…')}</span>`;
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const size = Math.floor(Math.min(bw, bh, 360)), gap = 8, s = Math.floor((size - gap * 2) / 3);
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="grid grid-cols-3" style="gap:${gap}px">${board.map((v, i) => {
      const hl = winLine.includes(i);
      const col = v === 'X' ? 'text-terracotta-300' : 'text-sage-300';
      return `<button type="button" data-i="${i}" class="rounded-2xl border-2 font-pixel flex items-center justify-center ${hl ? 'bg-amber-500/30 border-amber-400' : 'bg-warm-900 border-warm-700 active:bg-warm-800'} ${col}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.42)}px">${v || ''}</button>`;
    }).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => play(+b.dataset.i); });
    ui.ctrl.innerHTML = `
      <div class="grid grid-cols-3 gap-2">
        <button type="button" data-diff="easy" class="h-11 rounded-xl text-sm font-extrabold ${diff === 'easy' ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-200'}">😊 Kolay</button>
        <button type="button" data-diff="medium" class="h-11 rounded-xl text-sm font-extrabold ${diff === 'medium' ? 'bg-amber-600 text-white' : 'bg-warm-800 text-warm-200'}">🙂 Orta</button>
        <button type="button" data-diff="hard" class="h-11 rounded-xl text-sm font-extrabold ${diff === 'hard' ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-200'}">🧠 Usta</button>
      </div>`;
    ui.ctrl.querySelectorAll('[data-diff]').forEach(b => { b.onclick = () => { diff = b.dataset.diff; bgSave('bg_xox_diff_v1', diff); if (match.w || match.l || board.some(Boolean)) newMatch(); else render(); }; });
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 6. DÖRT TAŞ vs AI (7x6)
// =========================================================================
function startFourGame(area) {
  const ui = bgFrame(area);
  const C = 7, R = 6;
  let b, over, turn, winCells, lastMove;
  let diff = bgLoad('bg_four_diff_v1', 'normal');
  const score = bgLoad('bg_four_score_v1', { w: 0, l: 0 });

  const at = (bb, c, r) => bb[r * C + c];
  function dropRow(bb, c) { for (let r = R - 1; r >= 0; r--) if (!bb[r * C + c]) return r; return -1; }

  function findWin(bb) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const p = at(bb, c, r);
      if (!p) continue;
      for (const [dx, dy] of dirs) {
        const cells = [[c, r]];
        for (let k = 1; k < 4; k++) {
          const x = c + dx * k, y = r + dy * k;
          if (x < 0 || y < 0 || x >= C || y >= R || at(bb, x, y) !== p) break;
          cells.push([x, y]);
        }
        if (cells.length === 4) return { p, cells };
      }
    }
    return null;
  }

  function evalBoard(bb) {
    let s = 0;
    for (let r = 0; r < R; r++) if (at(bb, 3, r) === 2) s += 3; else if (at(bb, 3, r) === 1) s -= 3;
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dx, dy] of dirs) {
      const ex = c + dx * 3, ey = r + dy * 3;
      if (ex < 0 || ex >= C || ey < 0 || ey >= R) continue;
      let ai = 0, hu = 0;
      for (let k = 0; k < 4; k++) { const v = at(bb, c + dx * k, r + dy * k); if (v === 2) ai++; else if (v === 1) hu++; }
      if (ai && hu) continue;
      if (ai === 3) s += 5; else if (ai === 2) s += 2;
      if (hu === 3) s -= 6; else if (hu === 2) s -= 2;
    }
    return s;
  }

  function search(bb, depth, alpha, beta, maxing) {
    const w = findWin(bb);
    if (w) return w.p === 2 ? 100000 + depth : -100000 - depth;
    if (depth === 0 || bb.every(Boolean)) return evalBoard(bb);
    const order = [3, 2, 4, 1, 5, 0, 6];
    if (maxing) {
      let v = -Infinity;
      for (const c of order) {
        const r = dropRow(bb, c); if (r < 0) continue;
        bb[r * C + c] = 2; v = Math.max(v, search(bb, depth - 1, alpha, beta, false)); bb[r * C + c] = 0;
        alpha = Math.max(alpha, v); if (alpha >= beta) break;
      }
      return v;
    }
    let v = Infinity;
    for (const c of order) {
      const r = dropRow(bb, c); if (r < 0) continue;
      bb[r * C + c] = 1; v = Math.min(v, search(bb, depth - 1, alpha, beta, true)); bb[r * C + c] = 0;
      beta = Math.min(beta, v); if (alpha >= beta) break;
    }
    return v;
  }

  function aiMove() {
    const depth = diff === 'easy' ? 1 : (diff === 'normal' ? 3 : 5);
    let bestC = -1, bestV = -Infinity;
    [3, 2, 4, 1, 5, 0, 6].forEach(c => {
      const r = dropRow(b, c); if (r < 0) return;
      b[r * C + c] = 2;
      let v = search(b, depth - 1, -Infinity, Infinity, false);
      if (diff === 'easy') v += Math.random() * 8;
      b[r * C + c] = 0;
      if (v > bestV) { bestV = v; bestC = c; }
    });
    if (bestC >= 0) place(bestC, 2);
  }

  function place(c, p) {
    const r = dropRow(b, c);
    if (r < 0) return false;
    b[r * C + c] = p; lastMove = r * C + c;
    bgBeep(p === 1 ? 520 : 390, 0.07, 'triangle', 0.05);
    const w = findWin(b);
    if (w) {
      over = true; winCells = w.cells.map(([x, y]) => y * C + x);
      if (w.p === 1) { score.w++; bgReport('win', 'four', { diff }); } else { score.l++; bgReport('lose', 'four'); }
      bgSave('bg_four_score_v1', score);
      bgLater(() => bgBanner(ui.board, w.p === 1 ? '🎉 Kazandın!' : '🤖 Yapay zeka kazandı', `Skor: Sen ${score.w} – ${score.l} AI`, '▶ Yeni Tur', reset), 500);
    } else if (b.every(Boolean)) {
      over = true;
      bgReport('lose', 'four', { draw: true });
      bgLater(() => bgBanner(ui.board, '🤝 Berabere', 'Tahta doldu!', '▶ Yeni Tur', reset), 400);
    }
    turn = p === 1 ? 2 : 1;
    render();
    return true;
  }

  function play(c) {
    if (over || turn !== 1) return;
    if (!place(c, 1)) return;
    if (!over) bgLater(aiMove, 300);
  }

  function reset() {
    b = Array(C * R).fill(0); over = false; turn = 1; winCells = []; lastMove = -1;
    render();
  }

  function render() {
    ui.info.innerHTML = bgPill('🟠 Sen', score.w) + bgPill('🟢 AI', score.l) +
      `<span class="text-warm-300">${over ? '' : (turn === 1 ? 'Bir sütuna dokun' : 'AI düşünüyor…')}</span>`;
    const bw = ui.board.clientWidth - 16, bh = ui.board.clientHeight - 16;
    const s = Math.max(30, Math.floor(Math.min(bw / C, bh / R, 64)));
    const banner = ui.board.querySelector('.bg-banner');
    let cells = '';
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const v = b[r * C + c], i = r * C + c;
      const disc = v === 1 ? '#C2703D' : (v === 2 ? '#9AB683' : '#1C1712');
      const ring = winCells.includes(i) ? 'box-shadow:0 0 0 3px #FBBF24;' : (i === lastMove ? 'box-shadow:0 0 0 2px #F7F3EC55;' : '');
      cells += `<div data-c="${c}" class="flex items-center justify-center" style="width:${s}px;height:${s}px"><div class="rounded-full" style="width:${Math.round(s * 0.8)}px;height:${Math.round(s * 0.8)}px;background:${disc};${ring}"></div></div>`;
    }
    ui.board.innerHTML = `<div class="grid rounded-2xl p-2 bg-warm-700 border-2 border-warm-600" style="grid-template-columns:repeat(${C},${s}px)">${cells}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-c]').forEach(el => { el.onclick = () => play(+el.dataset.c); });
    ui.ctrl.innerHTML = `
      <div class="grid grid-cols-3 gap-2">
        <button type="button" data-diff="easy" class="h-11 rounded-xl text-xs font-extrabold ${diff === 'easy' ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-200'}">😊 Kolay</button>
        <button type="button" data-diff="normal" class="h-11 rounded-xl text-xs font-extrabold ${diff === 'normal' ? 'bg-amber-600 text-white' : 'bg-warm-800 text-warm-200'}">🙂 Orta</button>
        <button type="button" data-diff="hard" class="h-11 rounded-xl text-xs font-extrabold ${diff === 'hard' ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-200'}">🧠 Usta</button>
      </div>`;
    ui.ctrl.querySelectorAll('[data-diff]').forEach(el => { el.onclick = () => { diff = el.dataset.diff; bgSave('bg_four_diff_v1', diff); render(); }; });
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 7. KAYAN SAYILAR (4x4 sliding puzzle)
// =========================================================================
function startSlideGame(area) {
  const ui = bgFrame(area);
  const N = 4;
  let tiles, moves, seconds, started, done;

  function reset() {
    tiles = Array.from({ length: N * N }, (_, i) => (i + 1) % (N * N));
    let blank = N * N - 1, prev = -1;
    // Shuffle with random legal moves from the solved state -> always solvable
    for (let k = 0; k < 300; k++) {
      const opts = adj(blank).filter(i => i !== prev);
      const pick = opts[Math.floor(Math.random() * opts.length)];
      tiles[blank] = tiles[pick]; tiles[pick] = 0; prev = blank; blank = pick;
    }
    if (solved()) return reset();
    moves = 0; seconds = 0; started = false; done = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function adj(i) {
    const x = i % N, y = Math.floor(i / N), out = [];
    if (x > 0) out.push(i - 1); if (x < N - 1) out.push(i + 1);
    if (y > 0) out.push(i - N); if (y < N - 1) out.push(i + N);
    return out;
  }

  const solved = () => tiles.every((v, i) => v === (i + 1) % (N * N));

  function tap(i) {
    if (done) return;
    const blank = tiles.indexOf(0);
    const bx = blank % N, by = Math.floor(blank / N), x = i % N, y = Math.floor(i / N);
    if (bx !== x && by !== y) return;
    if (!started) { started = true; }
    const step = bx === x ? (y > by ? N : -N) : (x > bx ? 1 : -1);
    let cur = blank;
    while (cur !== i) { tiles[cur] = tiles[cur + step]; cur += step; moves++; }
    tiles[i] = 0;
    bgBeep(500 + Math.random() * 80, 0.04, 'triangle', 0.04);
    if (solved()) {
      done = true;
      const best = bgLoad('bg_slide_best_v1', null);
      if (!best || moves < best) bgSave('bg_slide_best_v1', moves);
      render();
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgReport('win', 'slide', { moves, seconds });
      bgBanner(ui.board, '🎉 Bulmaca çözüldü!', `<b class="text-amber-300">${moves}</b> hamle • ${seconds} sn`, '🔀 Yeniden Karıştır', reset);
      return;
    }
    render();
  }

  bgEvery(() => {
    if (started && !done) { seconds++; const el = document.getElementById('bgSlideTime'); if (el) el.textContent = seconds + ' sn'; }
  }, 1000);

  function render() {
    const best = bgLoad('bg_slide_best_v1', null);
    ui.info.innerHTML = bgPill('🔁 Hamle', moves) + bgPill('⏱️', seconds + ' sn', 'bgSlideTime') + bgPill('🏆', best || '—');
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight, gap = 6;
    const s = Math.max(44, Math.floor(Math.min((bw - gap * (N - 1)) / N, (bh - gap * (N - 1)) / N, 96)));
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="grid p-2 rounded-2xl bg-warm-900 border-2 border-warm-700" style="grid-template-columns:repeat(${N},${s}px);gap:${gap}px">${tiles.map((v, i) => {
      if (!v) return `<div style="width:${s}px;height:${s}px"></div>`;
      const home = v === i + 1;
      return `<button type="button" data-i="${i}" class="rounded-xl font-pixel border-b-4 active:scale-95 transition ${home ? 'bg-sage-600 border-sage-700 text-white' : 'bg-terracotta-600 border-terracotta-700 text-terracotta-200'}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.3)}px">${v}</button>`;
    }).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => tap(+b.dataset.i); });
    ui.ctrl.innerHTML = `<button type="button" id="bgSlideNew" class="w-full h-11 rounded-xl bg-warm-800 text-warm-100 text-sm font-extrabold">🔀 Yeniden Karıştır</button>`;
    document.getElementById('bgSlideNew').onclick = reset;
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 8. RENK SIRASI (memory sequence)
// =========================================================================
function startSimonGame(area) {
  const ui = bgFrame(area);
  const PADS = [
    { col: '#C2703D', lit: '#F0A36B', f: 329.6 },
    { col: '#657A56', lit: '#B5D49A', f: 392.0 },
    { col: '#2F6F8F', lit: '#7CCBF2', f: 493.9 },
    { col: '#B7791F', lit: '#FCD34D', f: 587.3 }
  ];
  let seq, idx, phase, best = bgLoad('bg_simon_best_v1', 0), lit = -1;

  function reset() {
    seq = []; idx = 0; phase = 'idle'; lit = -1;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function flash(i, ms) {
    lit = i; render(); bgBeep(PADS[i].f, ms / 1000, 'sine', 0.1);
    bgLater(() => { lit = -1; render(); }, ms);
  }

  function nextRound() {
    seq.push(Math.floor(Math.random() * 4));
    showSeq();
  }

  function showSeq() {
    idx = 0; phase = 'show'; render();
    const speed = Math.max(260, 560 - seq.length * 20);
    seq.forEach((p, k) => bgLater(() => flash(p, speed * 0.75), 600 + k * speed));
    bgLater(() => { phase = 'input'; render(); }, 600 + seq.length * speed);
  }

  function press(i) {
    if (phase !== 'input') return;
    flash(i, 220);
    if (i !== seq[idx]) {
      phase = 'over';
      const lvl = seq.length - 1;
      bgLater(() => bgBeep(150, 0.4, 'sawtooth', 0.06), 230);
      render();
      // Revive: the same sequence is shown again.
      bgOfferRevive(ui.board, () => bgLater(showSeq, 300), () => {
        if (lvl > best) { best = lvl; bgSave('bg_simon_best_v1', best); }
        bgReport('score', 'simon', { score: lvl });
        bgBanner(ui.board, '❌ Sıra karıştı!', `Ulaştığın seviye: <b class="text-amber-300">${lvl}</b> • Rekor: ${best}`, '▶ Tekrar Başla', () => { reset(); nextRound(); });
        render();
      });
      return;
    }
    idx++;
    if (idx === seq.length) { phase = 'show'; render(); bgLater(nextRound, 700); }
  }

  function render() {
    const lvl = seq.length;
    const msg = phase === 'idle' ? 'Başla’ya bas' : (phase === 'show' ? '👀 İzle…' : (phase === 'input' ? '👆 Sıra sende!' : ''));
    ui.info.innerHTML = bgPill('📶 Seviye', lvl) + bgPill('🏆 Rekor', best) + `<span class="text-warm-300">${msg}</span>`;
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight, gap = 12;
    const size = Math.floor(Math.min(bw, bh, 380)), s = Math.floor((size - gap) / 2);
    const banner = ui.board.querySelector('.bg-banner');
    const radius = ['48% 12px 12px 12px', '12px 48% 12px 12px', '12px 12px 12px 48%', '12px 12px 48% 12px'];
    ui.board.innerHTML = `<div class="grid grid-cols-2" style="gap:${gap}px">${PADS.map((p, i) => `
      <button type="button" data-i="${i}" class="border-4 border-warm-950 transition" style="width:${s}px;height:${s}px;border-radius:${radius[i]};background:${lit === i ? p.lit : p.col};${lit === i ? 'box-shadow:0 0 28px ' + p.lit + ';' : 'opacity:0.85;'}"></button>`).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { bgOn(b, 'pointerdown', e => { e.preventDefault(); press(+b.dataset.i); }); });
    ui.ctrl.innerHTML = `<button type="button" id="bgSimonStart" class="w-full h-11 rounded-xl text-sm font-extrabold ${phase === 'idle' ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-500'}">${phase === 'idle' ? '▶ Başla' : '🎧 Sesi aç, sırayı aklında tut'}</button>`;
    document.getElementById('bgSimonStart').onclick = () => { if (phase === 'idle') nextRound(); };
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 10. SUDOKU (9x9, unique-solution generator)
// =========================================================================
function bgSudokuSolve(g, limit) {
  // Counts solutions (stops at `limit`); g is a flat array of 81 (0 = empty).
  let count = 0;
  const ok = (i, v) => {
    const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3;
    for (let k = 0; k < 9; k++) {
      if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
      if (g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false;
    }
    return true;
  };
  const rec = () => {
    let best = -1, bestOpts = null;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const opts = [];
      for (let v = 1; v <= 9; v++) if (ok(i, v)) opts.push(v);
      if (!opts.length) return;
      if (!bestOpts || opts.length < bestOpts.length) { best = i; bestOpts = opts; if (opts.length === 1) break; }
    }
    if (best < 0) { count++; return; }
    for (const v of bestOpts) {
      g[best] = v; rec(); g[best] = 0;
      if (count >= limit) return;
    }
  };
  rec();
  return count;
}

function bgSudokuFull() {
  const g = Array(81).fill(0);
  const ok = (i, v) => {
    const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3;
    for (let k = 0; k < 9; k++) {
      if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
      if (g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false;
    }
    return true;
  };
  const fill = i => {
    if (i === 81) return true;
    const vals = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    for (const v of vals) { if (ok(i, v)) { g[i] = v; if (fill(i + 1)) return true; g[i] = 0; } }
    return false;
  };
  fill(0);
  return g;
}

function startSudokuGame(area) {
  const ui = bgFrame(area);
  let diff = bgLoad('bg_sudoku_diff_v1', 'easy');
  let sol, puzzle, cells, given, sel, mistakes, done, seconds;

  function reset() {
    sol = bgSudokuFull();
    puzzle = sol.slice();
    const target = diff === 'easy' ? 38 : 50;
    const order = [...Array(81).keys()].sort(() => Math.random() - 0.5);
    let removed = 0;
    for (const i of order) {
      if (removed >= target) break;
      const keep = puzzle[i];
      puzzle[i] = 0;
      if (bgSudokuSolve(puzzle.slice(), 2) !== 1) puzzle[i] = keep; else removed++;
    }
    cells = puzzle.slice();
    given = puzzle.map(v => v > 0);
    sel = cells.indexOf(0); mistakes = 0; done = false; seconds = 0;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function put(v) {
    if (done || sel < 0 || given[sel]) return;
    cells[sel] = v;
    if (v && v !== sol[sel]) { mistakes++; bgBeep(180, 0.15, 'triangle', 0.05); }
    else if (v) bgBeep(620, 0.05, 'triangle', 0.04);
    if (cells.every((x, i) => x === sol[i])) {
      done = true;
      render();
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgReport('win', 'sudoku', { diff, seconds, mistakes });
      const key = 'bg_sudoku_best_' + diff + '_v1', best = bgLoad(key, null);
      if (!best || seconds < best) bgSave(key, seconds);
      bgBanner(ui.board, '🎉 Sudoku çözüldü!', `${Math.floor(seconds / 60)} dk ${seconds % 60} sn • ${mistakes} hata`, '🔄 Yeni Sudoku', reset);
      return;
    }
    render();
  }

  bgEvery(() => { if (!done) { seconds++; const el = document.getElementById('bgSudokuTime'); if (el) el.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'); } }, 1000);
  bgOn(window, 'keydown', e => {
    if (/^[1-9]$/.test(e.key)) put(+e.key);
    else if (e.key === 'Backspace' || e.key === '0') put(0);
  });

  function render() {
    ui.info.innerHTML =
      `<button type="button" data-d="easy" class="px-2.5 py-1 rounded-lg border ${diff === 'easy' ? 'bg-terracotta-600 border-terracotta-400 text-white' : 'bg-warm-900 border-warm-700 text-warm-300'}">Kolay</button>` +
      `<button type="button" data-d="medium" class="px-2.5 py-1 rounded-lg border ${diff === 'medium' ? 'bg-terracotta-600 border-terracotta-400 text-white' : 'bg-warm-900 border-warm-700 text-warm-300'}">Orta</button>` +
      bgPill('⏱️', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'), 'bgSudokuTime') + bgPill('❌', mistakes);
    ui.info.querySelectorAll('[data-d]').forEach(b => { b.onclick = () => { diff = b.dataset.d; bgSave('bg_sudoku_diff_v1', diff); reset(); }; });

    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const s = Math.max(26, Math.floor(Math.min(bw - 10, bh - 10, 480) / 9));
    const selV = sel >= 0 ? cells[sel] : 0;
    const sr = Math.floor(sel / 9), sc = sel % 9;
    let html = '';
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9), c = i % 9, v = cells[i];
      const peer = sel >= 0 && (r === sr || c === sc || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3)));
      let bg = (Math.floor(r / 3) + Math.floor(c / 3)) % 2 ? 'bg-warm-900' : 'bg-warm-800';
      if (peer) bg = 'bg-warm-700';
      if (v && selV && v === selV) bg = 'bg-terracotta-700';
      if (i === sel) bg = 'bg-terracotta-500';
      const col = given[i] ? 'text-warm-50' : (v && v !== sol[i] ? 'text-rose-300' : 'text-amber-300');
      const bt = r % 3 === 0 ? 'border-t-2' : 'border-t', bl = c % 3 === 0 ? 'border-l-2' : 'border-l';
      const bb = r === 8 ? 'border-b-2' : '', br = c === 8 ? 'border-r-2' : '';
      html += `<button type="button" data-i="${i}" class="${bg} ${col} ${bt} ${bl} ${bb} ${br} border-warm-950 font-extrabold flex items-center justify-center" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.52)}px">${v || ''}</button>`;
    }
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="grid rounded-lg overflow-hidden" style="grid-template-columns:repeat(9,${s}px)">${html}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { sel = +b.dataset.i; render(); }; });

    const counts = Array(10).fill(0); cells.forEach(v => { if (v) counts[v]++; });
    const key = v => `<button type="button" data-v="${v}" class="flex-1 h-11 rounded-lg text-lg font-extrabold active:scale-95 transition ${v && counts[v] >= 9 ? 'bg-warm-900 text-warm-600' : 'bg-warm-700 text-warm-50'}">${v || '⌫'}</button>`;
    ui.ctrl.innerHTML = `<div class="flex flex-col gap-1.5"><div class="flex gap-1">${[1, 2, 3, 4, 5].map(key).join('')}</div><div class="flex gap-1">${[6, 7, 8, 9, 0].map(key).join('')}</div></div>`;
    ui.ctrl.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => put(+b.dataset.v); });
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 11. ADAM ASMACA (Turkish hangman with category hints)
// =========================================================================
const BG_TR_KEYS = [
  ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç']
];

const BG_HANGMAN_WORDS = [
  ['MEYVE', ['KARPUZ', 'ÇİLEK', 'MANDALİNA', 'ŞEFTALİ', 'ARMUT', 'KİRAZ', 'MUZ', 'ANANAS', 'ÜZÜM', 'İNCİR']],
  ['HAYVAN', ['ZÜRAFA', 'PENGUEN', 'KAPLUMBAĞA', 'TİLKİ', 'SİNCAP', 'KELEBEK', 'YUNUS', 'BAYKUŞ', 'ÖRDEK', 'ÇİTA']],
  ['ŞEHİR', ['İSTANBUL', 'ANKARA', 'İZMİR', 'TRABZON', 'ESKİŞEHİR', 'ANTALYA', 'MARDİN', 'BURSA', 'KONYA', 'ÇANAKKALE']],
  ['OKUL', ['DEFTER', 'SİLGİ', 'KALEMLİK', 'ÖĞRETMEN', 'TENEFFÜS', 'KÜTÜPHANE', 'SÖZLÜK', 'CETVEL', 'KARNE', 'ÖDEV']],
  ['MESLEK', ['DOKTOR', 'MÜHENDİS', 'AŞÇI', 'PİLOT', 'HEMŞİRE', 'AVUKAT', 'RESSAM', 'FIRINCI', 'ECZACI', 'MİMAR']],
  ['DOĞA', ['ŞELALE', 'GÖKKUŞAĞI', 'YANARDAĞ', 'ORMAN', 'ÇÖL', 'BULUT', 'NEHİR', 'BUZUL', 'YILDIZ', 'MAĞARA']],
  ['YİYECEK', ['MERCİMEK', 'BÖREK', 'MANTI', 'PİLAV', 'KÖFTE', 'BAKLAVA', 'SİMİT', 'DONDURMA', 'ÇORBA', 'LAHMACUN']]
];

// English mode categories (common nouns, A–Z only).
const BG_HANGMAN_WORDS_EN = [
  ['ANIMALS', ['GIRAFFE', 'PENGUIN', 'TURTLE', 'SQUIRREL', 'BUTTERFLY', 'DOLPHIN', 'OWL', 'DUCK', 'RABBIT', 'ELEPHANT']],
  ['FRUITS', ['WATERMELON', 'STRAWBERRY', 'PEACH', 'PEAR', 'CHERRY', 'BANANA', 'PINEAPPLE', 'GRAPE', 'ORANGE', 'MANGO']],
  ['SCHOOL', ['NOTEBOOK', 'ERASER', 'PENCIL', 'TEACHER', 'LIBRARY', 'DICTIONARY', 'RULER', 'HOMEWORK', 'BACKPACK', 'CLASSROOM']],
  ['JOBS', ['DOCTOR', 'ENGINEER', 'CHEF', 'PILOT', 'NURSE', 'LAWYER', 'PAINTER', 'BAKER', 'FARMER', 'ARCHITECT']],
  ['NATURE', ['WATERFALL', 'RAINBOW', 'VOLCANO', 'FOREST', 'DESERT', 'CLOUD', 'RIVER', 'GLACIER', 'MOUNTAIN', 'CAVE']],
  ['FOOD', ['SANDWICH', 'PANCAKE', 'SOUP', 'PASTA', 'CHEESE', 'COOKIE', 'POPCORN', 'NOODLE', 'SALAD', 'YOGURT']],
  ['SPORTS', ['FOOTBALL', 'TENNIS', 'SWIMMING', 'BASKETBALL', 'VOLLEYBALL', 'CYCLING', 'HOCKEY', 'SKATING', 'ARCHERY', 'BASEBALL']],
  ['HOME', ['KITCHEN', 'WINDOW', 'PILLOW', 'BLANKET', 'CARPET', 'MIRROR', 'STAIRS', 'CURTAIN', 'SOFA', 'LAMP']]
];

// Çince: kelimenin pinyin yazılışı tahmin edilir, tur bitince karakterleri gösterilir.
const BG_HANGMAN_WORDS_ZH = [
  ['动物', { XIONGMAO: '熊猫', LAOHU: '老虎', DAXIANG: '大象', HOUZI: '猴子', TUZI: '兔子', QIE: '企鹅', HUDIE: '蝴蝶', WUGUI: '乌龟', SHIZI: '狮子', HAITUN: '海豚' }],
  ['水果', { XIGUA: '西瓜', CAOMEI: '草莓', PINGGUO: '苹果', XIANGJIAO: '香蕉', PUTAO: '葡萄', BOLUO: '菠萝', NINGMENG: '柠檬', YINGTAO: '樱桃', MANGGUO: '芒果', JUZI: '橘子' }],
  ['学校', { LAOSHI: '老师', XUESHENG: '学生', JIAOSHI: '教室', QIANBI: '铅笔', XIANGPI: '橡皮', ZUOYE: '作业', KAOSHI: '考试', SHUBAO: '书包', ZIDIAN: '字典', TUSHUGUAN: '图书馆' }],
  ['职业', { YISHENG: '医生', HUSHI: '护士', LVSHI: '律师', CHUSHI: '厨师', JINGCHA: '警察', SIJI: '司机', HUAJIA: '画家', JIZHE: '记者', GONGCHENGSHI: '工程师', NONGMIN: '农民' }],
  ['自然', { TAIYANG: '太阳', YUELIANG: '月亮', XINGXING: '星星', CAIHONG: '彩虹', SENLIN: '森林', SHAMO: '沙漠', PUBU: '瀑布', HUOSHAN: '火山', HAIYANG: '海洋', HELIU: '河流' }],
  ['食物', { JIAOZI: '饺子', MIANTIAO: '面条', MIFAN: '米饭', MIANBAO: '面包', DANGAO: '蛋糕', DOUFU: '豆腐', JIDAN: '鸡蛋', BINGQILIN: '冰淇淋', QIAOKELI: '巧克力', BAOZI: '包子' }]
];

function startHangmanGame(area) {
  const ZH = !!(window.BG_WORDPACK && window.BG_WORDPACK.lang === 'zh');
  const EN = bgIsEn() || ZH;
  const SETS = ZH ? null : bgPackSets();
  const WORDS = SETS || (ZH ? BG_HANGMAN_WORDS_ZH.map(([c, m]) => [c, Object.keys(m)]) : EN ? BG_HANGMAN_WORDS_EN : BG_HANGMAN_WORDS);
  const shown = w => ZH ? w + ' • ' + BG_HANGMAN_WORDS_ZH.reduce((r, [, m]) => r || m[w], '') : w;
  const KEYS = SETS ? bgPackLetterRows() : (EN ? BG_EN_KEYS : BG_TR_KEYS);
  const ui = bgFrame(area);
  const MAX = 7;
  let word, cat, guessed, wrong, over;
  const score = bgLoad('bg_hangman_score_v1', { w: 0, l: 0 });

  function reset() {
    const [c, list] = WORDS[Math.floor(Math.random() * WORDS.length)];
    cat = c; word = list[Math.floor(Math.random() * list.length)];
    guessed = new Set(); wrong = 0; over = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function press(k) {
    if (over || guessed.has(k) || !KEYS.some(r => r.includes(k))) return;
    guessed.add(k);
    if (!word.includes(k)) { wrong++; bgBeep(200, 0.15, 'triangle', 0.05); }
    else bgBeep(640, 0.06, 'triangle', 0.05);
    const won = [...word].every(ch => guessed.has(ch));
    if (!won && wrong >= MAX && !_bg.revived) {
      over = true;
      render();
      // Revive: two more wrong guesses allowed.
      bgOfferRevive(ui.board, () => { wrong = Math.max(0, MAX - 2); over = false; render(); }, () => {
        score.l++; bgReport('lose', 'hangman'); bgSave('bg_hangman_score_v1', score);
        render();
        bgBanner(ui.board, '😅 Bu sefer olmadı!', `Kelime: <b class="text-amber-300" data-no-i18n>${shown(word)}</b>`, '▶ Yeni Kelime', reset);
      });
      return;
    }
    if (won || wrong >= MAX) {
      _bg.revived = false;
      over = true;
      if (won) { score.w++; bgReport('win', 'hangman', { wrong }); bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140); }
      else { score.l++; bgReport('lose', 'hangman'); }
      bgSave('bg_hangman_score_v1', score);
      render();
      bgLater(() => bgBanner(ui.board, won ? '🎉 Bildin!' : '😅 Bu sefer olmadı!', `Kelime: <b class="text-amber-300" data-no-i18n>${shown(word)}</b>`, '▶ Yeni Kelime', reset), 400);
      return;
    }
    render();
  }

  function gallows(w, h) {
    const part = n => wrong >= n ? '#ead4ae' : 'transparent';
    return `<svg viewBox="0 0 120 120" width="${w}" height="${h}" shape-rendering="crispEdges">
      <rect x="10" y="110" width="70" height="6" fill="#7a5236"/><rect x="24" y="8" width="6" height="104" fill="#7a5236"/>
      <rect x="24" y="8" width="64" height="6" fill="#7a5236"/><rect x="84" y="8" width="3" height="16" fill="#c49a6a"/>
      <circle cx="85.5" cy="33" r="9" fill="none" stroke="${part(1)}" stroke-width="4"/>
      <rect x="84" y="42" width="4" height="30" fill="${part(2)}"/>
      <line x1="86" y1="50" x2="72" y2="62" stroke="${part(3)}" stroke-width="4"/>
      <line x1="86" y1="50" x2="100" y2="62" stroke="${part(4)}" stroke-width="4"/>
      <line x1="86" y1="71" x2="74" y2="90" stroke="${part(5)}" stroke-width="4"/>
      <line x1="86" y1="71" x2="98" y2="90" stroke="${part(6)}" stroke-width="4"/>
      <rect x="80" y="30" width="3" height="3" fill="${part(7) === 'transparent' ? 'transparent' : '#c43a4a'}"/><rect x="88" y="30" width="3" height="3" fill="${part(7) === 'transparent' ? 'transparent' : '#c43a4a'}"/>
    </svg>`;
  }

  function render() {
    ui.info.innerHTML = bgPill('🏷️ Kategori', cat) + bgPill('❤️', (MAX - wrong) + '/' + MAX) + bgPill('🏆', score.w + '–' + score.l);
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const letters = [...word];
    const slot = Math.max(20, Math.min(40, Math.floor((bw - 16) / letters.length) - 4));
    const gh = Math.max(80, Math.min(bh - slot - 40, 260));
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="flex flex-col items-center gap-3">
      ${gallows(gh, gh)}
      <div class="flex gap-1" data-no-i18n${SETS && bgPackRtl() ? ' style="direction:rtl"' : ''}>${letters.map(ch => {
        const show = guessed.has(ch) || over;
        const missed = over && !guessed.has(ch);
        return `<div class="flex items-end justify-center border-b-4 border-warm-400 font-extrabold ${missed ? 'text-rose-300' : 'text-warm-50'}" style="width:${slot}px;height:${slot + 6}px;font-size:${Math.round(slot * 0.7)}px">${show ? ch : ''}</div>`;
      }).join('')}</div></div>`;
    if (banner) ui.board.appendChild(banner);
    ui.ctrl.innerHTML = `<div class="flex flex-col gap-1.5">${KEYS.map(row => `<div class="flex gap-1 justify-center">${row.map(k => {
      const st = guessed.has(k) ? (word.includes(k) ? 'bg-sage-600 text-white' : 'bg-warm-950 text-warm-600') : 'bg-warm-700 text-warm-50';
      return `<button type="button" data-k="${k}" class="flex-1 max-w-[44px] h-11 rounded-lg text-sm font-extrabold active:scale-95 transition ${st}">${k}</button>`;
    }).join('')}</div>`).join('')}</div>`;
    ui.ctrl.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => press(b.dataset.k); });
  }

  bgOn(window, 'keydown', e => {
    if (SETS) { const k = bgUpperW(e.key); if (KEYS.some(row => row.includes(k))) press(k); return; }
    if (EN) { if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toUpperCase()); return; }
    if (/^[a-zA-ZçğıöşüÇĞİÖŞÜ]$/.test(e.key)) press(bgUpperTR(e.key));
  });
  reset();
  return { resize: render };
}

// =========================================================================
// 12. KELİME AVI (word search, drag or tap-tap to select)
// =========================================================================
const BG_SEARCH_SETS = [
  ['OKUL', ['KALEM', 'DEFTER', 'SİLGİ', 'KİTAP', 'ÖDEV', 'SINAV', 'TAHTA', 'ÇANTA']],
  ['DOĞA', ['AĞAÇ', 'ÇİÇEK', 'DENİZ', 'BULUT', 'GÜNEŞ', 'YAĞMUR', 'TOPRAK', 'RÜZGAR']],
  ['HAYVAN', ['KEDİ', 'KÖPEK', 'TİLKİ', 'AYI', 'KUZU', 'PANDA', 'BAYKUŞ', 'TAVŞAN']],
  ['MUTFAK', ['TABAK', 'KAŞIK', 'ÇATAL', 'TENCERE', 'BARDAK', 'FIRIN', 'ÇAYDANLIK', 'KUPA']],
  ['RENK', ['KIRMIZI', 'MAVİ', 'YEŞİL', 'SARI', 'MOR', 'TURUNCU', 'PEMBE', 'BEYAZ']]
];

const BG_SEARCH_SETS_EN = [
  ['SCHOOL', ['PENCIL', 'BOOK', 'RULER', 'ERASER', 'EXAM', 'DESK', 'PAPER', 'CLASS']],
  ['NATURE', ['TREE', 'FLOWER', 'OCEAN', 'CLOUD', 'SUN', 'RAIN', 'WIND', 'RIVER']],
  ['ANIMALS', ['CAT', 'DOG', 'FOX', 'BEAR', 'LION', 'PANDA', 'OWL', 'RABBIT']],
  ['KITCHEN', ['PLATE', 'SPOON', 'FORK', 'CUP', 'BOWL', 'OVEN', 'KETTLE', 'MUG']],
  ['COLORS', ['RED', 'BLUE', 'GREEN', 'YELLOW', 'PURPLE', 'ORANGE', 'PINK', 'WHITE']],
  ['SPORTS', ['TENNIS', 'GOLF', 'SOCCER', 'CHESS', 'RUGBY', 'HOCKEY', 'SKIING', 'KARATE']],
  ['WEATHER', ['SNOW', 'STORM', 'FOG', 'SUNNY', 'THUNDER', 'WINDY', 'FROST', 'CLOUDY']]
];

// Kategoriler 40 kelimeyle sınırlı; tabloların yarısı dilin yaygın kelime
// listesinden gelir (Günün Kelimesi ile aynı kaynak), böylece hep yeni kelime çıkar.
function bgMixedSearchSet() {
  const p = bgPack();
  let pool = [];
  if (p && p.words) Object.values(p.words).forEach(l => { pool = pool.concat(l.slice(0, 700).map(w => w[0])); });
  else if (bgIsEn()) { if (typeof EN_WORDS !== 'undefined') pool = EN_WORDS.map(w => w[0]); }
  else [typeof TDK_WORDS4 !== 'undefined' ? TDK_WORDS4 : [], typeof TDK_WORDS !== 'undefined' ? TDK_WORDS : [], typeof TDK_WORDS6 !== 'undefined' ? TDK_WORDS6 : []].forEach(l => { pool = pool.concat(l.map(w => w[0])); });
  pool = [...new Set(pool.map(w => bgUpperW(String(w))))].filter(w => [...w].length >= 3 && [...w].length <= 8);
  if (pool.length < 60) return null;
  const pick = [];
  while (pick.length < 10) { const w = pool[Math.floor(Math.random() * pool.length)]; if (!pick.some(x => x.includes(w) || w.includes(x))) pick.push(w); }
  return ['Karışık', pick];
}

function startWordSearchGame(area) {
  const EN = bgIsEn();
  const idioms = bgPackIdioms();
  const SETS = bgPackSets() || (idioms ? [['成语', idioms]] : (EN ? BG_SEARCH_SETS_EN : BG_SEARCH_SETS));
  const rnd = Math.random;
  const ui = bgFrame(area);
  const N = 9;
  const ALPHA = bgPackSets() ? [...new Set(SETS.map(x => x[1].join('')).join(''))]
    : (idioms ? [...idioms.join('')] : (EN ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'));
  const COLORS = ['bg-sage-600', 'bg-terracotta-600', 'bg-sky-700', 'bg-amber-600', 'bg-dusty-500', 'bg-rose-700'];
  let grid, words, found, foundCells, anchor, drag, cat, seconds, done;

  function place(word) {
    const dirs = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [1, -1]];
    const L = [...word];
    for (let t = 0; t < 200; t++) {
      const [dx, dy] = dirs[Math.floor(rnd() * dirs.length)];
      const x0 = Math.floor(rnd() * N), y0 = Math.floor(rnd() * N);
      const x1 = x0 + dx * (L.length - 1), y1 = y0 + dy * (L.length - 1);
      if (x1 < 0 || x1 >= N || y1 < 0 || y1 >= N) continue;
      let fits = true;
      for (let k = 0; k < L.length; k++) { const c = grid[(y0 + dy * k) * N + x0 + dx * k]; if (c && c !== L[k]) { fits = false; break; } }
      if (!fits) continue;
      const cells = [];
      for (let k = 0; k < L.length; k++) { const i = (y0 + dy * k) * N + x0 + dx * k; grid[i] = L[k]; cells.push(i); }
      return cells;
    }
    return null;
  }

  function reset() {
    const set = (!idioms && rnd() < 0.5 && bgMixedSearchSet()) || SETS[Math.floor(rnd() * SETS.length)];
    cat = set[0];
    const pool = set[1].filter(w => [...w].length <= N);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    grid = Array(N * N).fill('');
    words = [];
    for (const w of pool) { if (words.length >= 6) break; const cells = place(w); if (cells) words.push({ w, cells }); }
    grid = grid.map(c => c || ALPHA[Math.floor(rnd() * ALPHA.length)]);
    found = []; foundCells = {}; anchor = -1; drag = null; seconds = 0; done = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function lineCells(a, b) {
    const ax = a % N, ay = Math.floor(a / N), bx = b % N, by = Math.floor(b / N);
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay), len = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    if (!(ax === bx || ay === by || Math.abs(bx - ax) === Math.abs(by - ay))) return null;
    const out = [];
    for (let k = 0; k <= len; k++) out.push((ay + dy * k) * N + ax + dx * k);
    return out;
  }

  function tryLine(cells) {
    if (!cells || cells.length < 2) return false;
    // Rastgele harfler kelimeyi başka yerde de oluşturabilir: harfler tutuyorsa sayılır.
    const text = cells.map(i => grid[i]).join(''), back = cells.slice().reverse().map(i => grid[i]).join('');
    const hit = words.find(w => !found.includes(w.w) && (w.w === text || w.w === back));
    if (!hit) { bgBeep(220, 0.08, 'triangle', 0.04); return false; }
    found.push(hit.w);
    cells.forEach(i => { foundCells[i] = COLORS[(found.length - 1) % COLORS.length]; });
    bgBeep(660, 0.08); bgLater(() => bgBeep(880, 0.1), 90);
    if (found.length === words.length) {
      done = true;
      render();
      bgReport('win', 'wordsearch', { seconds });
      bgBanner(ui.board, '🎉 Hepsini buldun!', `${words.length} kelime • ${seconds} sn`, '🔄 Yeni Tablo', reset);
      return true;
    }
    return true;
  }

  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.dataset && el.dataset.c !== undefined ? +el.dataset.c : -1;
  }

  bgEvery(() => { if (!done) { seconds++; const el = document.getElementById('bgWsTime'); if (el) el.textContent = seconds + ' sn'; } }, 1000);

  function paintSelection(cells) {
    ui.board.querySelectorAll('[data-c]').forEach(b => {
      const i = +b.dataset.c;
      b.classList.toggle('ring-2', !!(cells && cells.includes(i)));
      b.classList.toggle('ring-amber-300', !!(cells && cells.includes(i)));
    });
  }

  function render() {
    ui.info.innerHTML = bgPill('🏷️', cat) + bgPill('✅', found.length + '/' + words.length) + bgPill('⏱️', seconds + ' sn', 'bgWsTime');
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const s = Math.max(28, Math.floor(Math.min(bw - 8, bh - 8, 460) / N) - 2);
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div id="bgWsGrid" data-no-i18n class="grid gap-0.5 p-1 rounded-xl bg-warm-900 border-2 border-warm-700" style="grid-template-columns:repeat(${N},${s}px);touch-action:none">${grid.map((ch, i) => {
      const fc = foundCells[i];
      const cls = fc ? fc + ' text-white' : (i === anchor ? 'bg-amber-600 text-white' : 'bg-warm-800 text-warm-100');
      return `<div data-c="${i}" class="${cls} rounded-md flex items-center justify-center font-extrabold select-none" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.5)}px">${ch}</div>`;
    }).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    const gridEl = document.getElementById('bgWsGrid');
    gridEl.onpointerdown = e => {
      const c = cellAt(e.clientX, e.clientY); if (c < 0 || done) return;
      drag = { start: c, cur: c };
      try { gridEl.setPointerCapture(e.pointerId); } catch (er) {}
    };
    gridEl.onpointermove = e => {
      if (!drag) return;
      const c = cellAt(e.clientX, e.clientY);
      if (c >= 0 && c !== drag.cur) { drag.cur = c; paintSelection(lineCells(drag.start, c)); }
    };
    gridEl.onpointerup = () => {
      if (!drag) return;
      const { start, cur } = drag; drag = null;
      if (start !== cur) { anchor = -1; tryLine(lineCells(start, cur)); if (!done) render(); return; }
      // Tap-tap mode: first tap sets the anchor, second tap closes the line
      if (anchor < 0) { anchor = start; render(); return; }
      const a = anchor; anchor = -1;
      if (a !== start) tryLine(lineCells(a, start));
      if (!done) render();
    };
    ui.ctrl.innerHTML = `<div data-no-i18n class="flex flex-wrap gap-1 justify-center">${words.map(w => {
      const f = found.includes(w.w);
      return `<span class="px-2 py-1 rounded-lg text-xs font-extrabold ${f ? 'bg-sage-700 text-sage-200 line-through' : 'bg-warm-800 text-warm-100'}">${w.w}</span>`;
    }).join('')}</div>`;
  }

  reset();
  return { resize: render, _debug: () => ({ words, tryLine }) };
}

// =========================================================================
// 13. TUĞLA KIRICI (brick breaker)
// =========================================================================
function startBricksGame(area) {
  const ui = bgFrame(area);
  const canvas = document.createElement('canvas');
  canvas.className = 'rounded-xl border-2 border-warm-700 bg-warm-900';
  canvas.style.touchAction = 'none';
  let ctx, W = 300, H = 420;
  let paddle, ball, bricks, lives, score, level, state, best = bgLoad('bg_bricks_best_v1', 0);
  const ROWS_COLS = ['#c45a5a', '#e0904a', '#e0c45a', '#6fa86a', '#4f7fae', '#8a6aa8'];

  function layout() {
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    W = Math.max(240, Math.min(bw - 4, 480)); H = Math.max(260, Math.min(bh - 4, Math.round(W * 1.5)));
    ctx = bgFitCanvas(canvas, W, H);
    if (!ui.board.contains(canvas)) { ui.board.innerHTML = ''; ui.board.appendChild(canvas); }
    if (bricks) buildBricks(true);
    draw();
  }

  function buildBricks(keepAlive) {
    const cols = 8, rows = Math.min(6, 3 + level), gap = 4, top = 40;
    const bwid = (W - gap * (cols + 1)) / cols, bh = 14;
    const old = bricks;
    bricks = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const alive = keepAlive && old ? (old.find(b => b.r === r && b.c === c) || { alive: false }).alive : true;
      bricks.push({ r, c, x: gap + c * (bwid + gap), y: top + r * (bh + gap), w: bwid, h: bh, alive, color: ROWS_COLS[r % ROWS_COLS.length] });
    }
  }

  function serve() {
    paddle.x = W / 2 - paddle.w / 2;
    const sp = 4 + level * 0.6;
    ball = { x: W / 2, y: H - 60, vx: (Math.random() < 0.5 ? -1 : 1) * sp * 0.6, vy: -sp, r: 6 };
    state = 'ready';
  }

  function reset() {
    level = 1; lives = 3; score = 0;
    paddle = { w: Math.max(60, W * 0.22), h: 10, x: 0 };
    buildBricks(false); serve();
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    info(); draw();
  }

  function info() {
    ui.info.innerHTML = bgPill('⭐', score) + bgPill('❤️', lives) + bgPill('📶 Seviye', level) + bgPill('🏆', best);
  }

  function step(dt) {
    if (state !== 'play') return;
    const k = dt / 16.7;
    ball.x += ball.vx * k; ball.y += ball.vy * k;
    if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
    if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
    const py = H - 24;
    if (ball.vy > 0 && ball.y + ball.r >= py && ball.y + ball.r <= py + paddle.h + 8 && ball.x >= paddle.x - 4 && ball.x <= paddle.x + paddle.w + 4) {
      const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const sp = Math.hypot(ball.vx, ball.vy);
      ball.vx = sp * hit * 0.8; ball.vy = -Math.sqrt(Math.max(1, sp * sp - ball.vx * ball.vx));
      bgBeep(420, 0.04, 'square', 0.03);
    }
    for (const b of bricks) {
      if (!b.alive) continue;
      if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w && ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
        b.alive = false; score += 10;
        const ox = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
        const oy = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
        if (ox < oy) ball.vx = -ball.vx; else ball.vy = -ball.vy;
        bgBeep(600 + b.r * 60, 0.05, 'triangle', 0.04);
        info();
        break;
      }
    }
    if (bricks.every(b => !b.alive)) {
      state = 'between';
      if (score > best) { best = score; bgSave('bg_bricks_best_v1', best); info(); }
      bgReport('win', 'bricks', { level, score });
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgBanner(ui.board, `🎉 Seviye ${level} bitti!`, `Skor: <b class="text-amber-300">${score}</b>`, '▶ Sonraki Seviye', () => { level++; buildBricks(false); serve(); info(); });
      return;
    }
    if (ball.y - ball.r > H) {
      lives--; info();
      bgBeep(160, 0.3, 'sawtooth', 0.05);
      if (lives <= 0) {
        state = 'over';
        // Revive: one extra life.
        bgOfferRevive(ui.board, () => { lives = 1; serve(); info(); }, () => {
          if (score > best) { best = score; bgSave('bg_bricks_best_v1', best); }
          bgReport('score', 'bricks', { score });
          info();
          bgBanner(ui.board, '💥 Oyun Bitti', `Skorun: <b class="text-amber-300">${score}</b> • Rekor: ${best}`, '🔄 Tekrar Oyna', reset);
        });
      } else serve();
    }
  }

  function draw() {
    if (!ctx || !paddle) return;
    ctx.fillStyle = '#2A2420'; ctx.fillRect(0, 0, W, H);
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color; ctx.fillRect(Math.round(b.x), b.y, Math.round(b.w), b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(Math.round(b.x), b.y, Math.round(b.w), 3);
    }
    ctx.fillStyle = '#DDA986'; ctx.fillRect(Math.round(paddle.x), H - 24, Math.round(paddle.w), paddle.h);
    ctx.fillStyle = '#F7F3EC'; ctx.fillRect(Math.round(ball.x - ball.r), Math.round(ball.y - ball.r), ball.r * 2, ball.r * 2);
    if (state === 'ready') {
      ctx.fillStyle = '#E4D7C0'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(tr('Başlamak için dokun'), W / 2, H / 2 + 40);
    }
  }

  const movePaddle = e => {
    const r = canvas.getBoundingClientRect();
    paddle.x = Math.max(0, Math.min(W - paddle.w, e.clientX - r.left - paddle.w / 2));
    if (state === 'ready') ball.x = paddle.x + paddle.w / 2;
  };
  bgOn(canvas, 'pointerdown', e => { movePaddle(e); if (state === 'ready') state = 'play'; });
  bgOn(canvas, 'pointermove', movePaddle);
  bgOn(window, 'keydown', e => {
    if (e.key === 'ArrowLeft') paddle.x = Math.max(0, paddle.x - 24);
    if (e.key === 'ArrowRight') paddle.x = Math.min(W - paddle.w, paddle.x + 24);
    if (e.key === ' ' && state === 'ready') state = 'play';
  });
  bgLoop(dt => { step(dt); draw(); });
  ui.ctrl.innerHTML = '<div class="text-center text-[11px] text-warm-400">Parmağını sürükleyerek raketi yönet.</div>';
  layout(); reset();
  return { resize: layout };
}

// =========================================================================
// 15. IŞIKLARI SÖNDÜR (5x5 lights-out)
// =========================================================================
function startLightsGame(area) {
  const ui = bgFrame(area);
  const N = 5;
  let on, moves, done, level = 1, sol = new Set(), hintAt = -1;

  function toggle(i) {
    if (!sol.delete(i)) sol.add(i); // kalan çözüm: bu lambalara birer kez dokunmak
    const x = i % N, y = Math.floor(i / N);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < N && ny >= 0 && ny < N) on[ny * N + nx] = !on[ny * N + nx];
    });
  }

  function reset() {
    on = Array(N * N).fill(false);
    // Random presses from the dark board -> always solvable
    sol = new Set(); hintAt = -1;
    const presses = Math.min(14, 2 + level);
    const all = [...Array(N * N).keys()];
    do { while (sol.size < presses) { const i = all[Math.floor(Math.random() * all.length)]; if (!sol.has(i)) toggle(i); } } while (on.every(v => !v) && (toggle(12), true) && on.every(v => !v));
    moves = 0; done = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function tap(i) {
    if (done) return;
    toggle(i); moves++; hintAt = -1;
    bgBeep(on[i] ? 700 : 450, 0.05, 'triangle', 0.04);
    if (on.every(v => !v)) {
      done = true;
      render();
      bgReport('win', 'lights', { level, moves });
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgBanner(ui.board, '🌙 Tüm ışıklar söndü!', `${moves} hamle • Seviye ${level}`, '▶ Sonraki Seviye', () => { level++; reset(); });
      return;
    }
    render();
  }

  function render() {
    ui.info.innerHTML = bgPill('📶 Seviye', level) + bgPill('🔁 Hamle', moves) + bgPill('💡', on.filter(Boolean).length);
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight, gap = 8;
    const s = Math.max(40, Math.floor(Math.min((bw - gap * (N - 1) - 16) / N, (bh - gap * (N - 1) - 16) / N, 84)));
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="grid p-2 rounded-2xl bg-warm-900 border-2 border-warm-700" style="grid-template-columns:repeat(${N},${s}px);gap:${gap}px">${on.map((v, i) =>
      `<button type="button" data-i="${i}" class="rounded-xl border-b-4 active:scale-95 transition ${v ? 'bg-amber-300 border-amber-500 shadow-lg' : 'bg-warm-800 border-warm-950'}" style="width:${s}px;height:${s}px"></button>`).join('')}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => tap(+b.dataset.i); });
    if (hintAt >= 0) { const h = ui.board.querySelector(`[data-i="${hintAt}"]`); if (h) h.style.boxShadow = '0 0 0 3px #38bdf8'; }
    ui.ctrl.innerHTML = `<div class="text-center text-[11px] text-warm-400 mb-2">Bir lambaya dokunmak onu ve 4 komşusunu değiştirir. Hepsini söndür!</div>
      <button type="button" data-r="hint" class="w-full h-11 rounded-xl bg-warm-800 text-warm-100 text-sm font-extrabold">💡 İpucu</button>`;
    ui.ctrl.querySelector('[data-r="hint"]').onclick = () => { if (!done && sol.size) { hintAt = [...sol][0]; render(); } };
  }

  reset();
  return { resize: render };
}

// =========================================================================
// 16. KELİME KARIŞTIRMA (anagram, 5-word rounds)
// =========================================================================
const BG_ANAGRAM_WORDS = ['KİTAPLIK', 'BAHÇE', 'GÜNEŞLİ', 'PENCERE', 'ÇİKOLATA', 'DENİZCİ', 'KARDELEN', 'YILDIZ', 'ÖĞRENCİ', 'TELEFON',
  'MERDİVEN', 'BİSİKLET', 'KUMSAL', 'PAPATYA', 'SÖZLÜK', 'GÖZLÜK', 'ŞEMSİYE', 'BULMACA', 'MÜZİSYEN', 'KAPLUMBAĞA',
  'ORMAN', 'HAZİNE', 'GECELİK', 'TAKVİM', 'SANDALYE', 'DÜDÜK', 'FENER', 'HALI', 'KANEPE', 'DOLAP', 'YASTIK', 'ÇAYDANLIK'];

const BG_ANAGRAM_WORDS_EN = ['BOOKSHELF', 'SUNSHINE', 'WINDOW', 'CHOCOLATE', 'SAILOR', 'SNOWDROP', 'LIBRARY', 'PHONE',
  'LADDER', 'BICYCLE', 'BEACH', 'DAISY', 'GLASSES', 'UMBRELLA', 'PUZZLE', 'MUSICIAN', 'TURTLE', 'JUNGLE',
  'TREASURE', 'CALENDAR', 'CHAIR', 'WHISTLE', 'LANTERN', 'CARPET', 'PILLOW', 'TEAPOT', 'PLANET', 'RAINBOW',
  'HOLIDAY', 'KETTLE', 'BLANKET', 'PENGUIN'];

// Scramble needs 4-9 letters; Chinese scrambles the four characters of an idiom.
function bgAnagramWords() {
  if (bgPackSets()) return bgPackSets().flatMap(x => x[1]).filter(w => { const n = [...w].length; return n >= 4 && n <= 9; });
  return bgPackIdioms() || (bgIsEn() ? BG_ANAGRAM_WORDS_EN : BG_ANAGRAM_WORDS);
}

// Dilin geçerli kelime listelerinde var mı? (5-6 harf; diğer uzunluklarda yalnızca hedef kelime sayılır)
function bgIsRealWord(w) {
  const p = bgPack(), up = x => bgUpperW(x);
  const has = l => l && l.some && l.some(x => up(x) === w);
  const n = [...w].length;
  if (p) return !!(p.valid && p.valid[n] && has(p.valid[n].split(' ')));
  const s = bgIsEn() ? (n === 5 ? typeof EN_VALID !== 'undefined' && EN_VALID : n === 6 && typeof EN_VALID6 !== 'undefined' && EN_VALID6)
    : (n === 5 ? typeof TDK_VALID !== 'undefined' && TDK_VALID : n === 6 && typeof TDK_VALID6 !== 'undefined' && TDK_VALID6);
  return !!(s && has([...s]));
}

function startAnagramGame(area) {
  const RTL = bgPackRtl() ? 'direction:rtl' : '';
  const ui = bgFrame(area);
  const ROUND = 5;
  let list, idx, word, tiles, picked, score, hints, done;

  function shuffle(w) {
    const a = [...w];
    for (let t = 0; t < 10; t++) {
      a.sort(() => Math.random() - 0.5);
      if (a.join('') !== w) break;
    }
    return a;
  }

  function newWord() {
    word = list[idx];
    tiles = shuffle(word).map((ch, i) => ({ ch, i, used: false }));
    picked = []; hints = 0;
    render();
  }

  function reset() {
    list = bgAnagramWords().slice().sort(() => Math.random() - 0.5).slice(0, ROUND);
    idx = 0; score = 0; done = false;
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    newWord();
  }

  function pick(t) {
    if (done || t.used) return;
    t.used = true; picked.push(t);
    bgBeep(520 + picked.length * 30, 0.04, 'triangle', 0.04);
    if (picked.length === [...word].length) check(); else render();
  }

  function check() {
    const guess = picked.map(t => t.ch).join('');
    if (guess === word || bgAnagramWords().includes(guess) || bgIsRealWord(guess)) {
      score += Math.max(1, 3 - hints);
      bgBeep(660, 0.1); bgLater(() => bgBeep(880, 0.12), 110);
      idx++;
      if (idx >= ROUND) {
        done = true;
        render();
        bgReport('win', 'anagram', { score });
        bgBanner(ui.board, '🎉 Tur tamam!', `Puanın: <b class="text-amber-300">${score}</b> / ${ROUND * 3}`, '▶ Yeni Tur', reset);
        return;
      }
      bgToast(area, '✅ Doğru: ' + guess);
      newWord();
    } else {
      bgBeep(200, 0.15, 'triangle', 0.05);
      bgToast(area, '❌ Olmadı, tekrar dene');
      tiles.forEach(t => { t.used = false; }); picked = [];
      render();
    }
  }

  function hint() {
    if (done) return;
    // Rebuild the pick so the next correct letter is placed
    tiles.forEach(t => { t.used = false; }); picked = [];
    hints++;
    const L = [...word];
    for (let k = 0; k < Math.min(hints, L.length - 1); k++) {
      const t = tiles.find(tt => !tt.used && tt.ch === L[k]);
      if (t) { t.used = true; picked.push(t); }
    }
    render();
  }

  function render() {
    ui.info.innerHTML = bgPill('📝 Kelime', Math.min(idx + 1, ROUND) + '/' + ROUND) + bgPill('⭐', score) + bgPill('💡', hints);
    const L = [...word];
    const bw = ui.board.clientWidth;
    const s = Math.max(30, Math.min(52, Math.floor((bw - 16) / L.length) - 6));
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="flex flex-col items-center gap-5">
      <div class="flex gap-1.5" data-no-i18n style="${RTL}">${L.map((_, k) => `<div class="rounded-lg border-2 ${picked[k] ? 'bg-warm-800 border-amber-400 text-amber-300' : 'bg-warm-900 border-warm-700'} flex items-center justify-center font-extrabold" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.5)}px">${picked[k] ? picked[k].ch : ''}</div>`).join('')}</div>
      <div class="flex flex-wrap justify-center gap-1.5" data-no-i18n style="${RTL}">${tiles.map((t, k) => `<button type="button" data-t="${k}" class="rounded-xl border-b-4 font-extrabold active:scale-95 transition ${t.used ? 'bg-warm-900 border-warm-950 text-warm-700' : 'bg-terracotta-600 border-terracotta-700 text-white'}" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.5)}px">${t.ch}</button>`).join('')}</div>
    </div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => pick(tiles[+b.dataset.t]); });
    ui.ctrl.innerHTML = `<div class="grid grid-cols-3 gap-2">
      <button type="button" id="bgAnUndo" class="h-11 rounded-xl bg-warm-800 text-warm-100 text-sm font-extrabold">⌫ Geri</button>
      <button type="button" id="bgAnShuf" class="h-11 rounded-xl bg-warm-800 text-warm-100 text-sm font-extrabold">🔀 Karıştır</button>
      <button type="button" id="bgAnHint" class="h-11 rounded-xl bg-amber-600 text-white text-sm font-extrabold">💡 İpucu</button></div>`;
    document.getElementById('bgAnUndo').onclick = () => { const t = picked.pop(); if (t) { t.used = false; render(); } };
    document.getElementById('bgAnShuf').onclick = () => { tiles.sort(() => Math.random() - 0.5); render(); };
    document.getElementById('bgAnHint').onclick = hint;
  }

  bgOn(window, 'keydown', e => {
    if (e.key === 'Backspace') { const t = picked.pop(); if (t) { t.used = false; render(); } return; }
    if ([...e.key].length === 1) { const k = bgUpperW(e.key); const t = tiles.find(tt => !tt.used && tt.ch === k); if (t) pick(t); }
  });
  reset();
  return { resize: render };
}

// =========================================================================
// 17. REFLEKS TESTİ (reaction time, 5 tries)
// =========================================================================
function startReactionGame(area) {
  const ui = bgFrame(area);
  let state, tries, goAt, waitH, best = bgLoad('bg_reaction_best_v1', null);

  function reset() {
    tries = []; state = 'idle';
    const b = ui.board.querySelector('.bg-banner'); if (b) b.remove();
    render();
  }

  function arm() {
    state = 'wait';
    render();
    waitH = bgLater(() => { state = 'go'; goAt = performance.now(); bgBeep(880, 0.08); render(); }, 1200 + Math.random() * 2500);
  }

  function tap() {
    if (state === 'idle' || state === 'result') { arm(); return; }
    if (state === 'wait') {
      clearTimeout(waitH);
      state = 'early'; bgBeep(180, 0.2, 'triangle', 0.05);
      render();
      return;
    }
    if (state === 'early') { arm(); return; }
    if (state === 'go') {
      const ms = Math.round(performance.now() - goAt);
      tries.push(ms);
      if (tries.length >= 5) {
        const avg = Math.round(tries.reduce((a, b) => a + b, 0) / tries.length);
        if (!best || avg < best) { best = avg; bgSave('bg_reaction_best_v1', best); }
        bgReport('score', 'reaction', { score: avg, unit: 'ms' });
        state = 'done';
        render();
        bgBanner(ui.board, '⚡ Ortalama: ' + avg + ' ms', tries.join(' • ') + ' ms', '🔄 Tekrar', reset);
        return;
      }
      state = 'result';
      render();
    }
  }

  function render() {
    ui.info.innerHTML = bgPill('🎯 Deneme', tries.length + '/5') + bgPill('🏆', best ? best + ' ms' : '—');
    const msgs = {
      idle: ['bg-warm-800 border-warm-600', '👆 Başlamak için dokun', 'Ekran yeşile dönünce hemen dokun!'],
      wait: ['bg-rose-800 border-rose-500', '⏳ Bekle...', 'Yeşili bekle'],
      go: ['bg-sage-600 border-sage-300', '⚡ ŞİMDİ!', 'Dokun!'],
      early: ['bg-amber-700 border-amber-400', '🙈 Erken!', 'Tekrar denemek için dokun'],
      result: ['bg-warm-800 border-warm-600', (tries[tries.length - 1] || 0) + ' ms', 'Sonraki deneme için dokun'],
      done: ['bg-warm-800 border-warm-600', '✔', '']
    };
    const [cls, big, small] = msgs[state];
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<button type="button" id="bgReactPad" class="w-full h-full max-w-md rounded-3xl border-4 ${cls} flex flex-col items-center justify-center gap-2 text-center">
      <span class="text-3xl font-extrabold text-warm-50">${big}</span><span class="text-sm text-warm-100">${small}</span></button>`;
    if (banner) ui.board.appendChild(banner);
    const pad = document.getElementById('bgReactPad');
    pad.onpointerdown = e => { e.preventDefault(); tap(); };
    ui.ctrl.innerHTML = '<div class="text-center text-[11px] text-warm-400">5 denemenin ortalaması alınır.</div>';
  }

  reset();
  return { resize: render };
}

// =========================================================================
// HUB: list rendering + fullscreen overlay management
// =========================================================================
// =========================================================================
// 16. 2048 (sayı birleştirme)
// =========================================================================
// Pure move: returns { cells, gained, moved, slides:[{from,to,merged}] }.
function bgMergeMove(cells, dir) {
  const N = 4, out = Array(N * N).fill(0), slides = [];
  let gained = 0, moved = false;
  for (let k = 0; k < N; k++) {
    const line = [];
    for (let j = 0; j < N; j++) line.push(dir === 'left' ? k * N + j : dir === 'right' ? k * N + N - 1 - j : dir === 'up' ? j * N + k : (N - 1 - j) * N + k);
    let w = 0, open = -1;                       // open: slot whose tile may still merge
    line.forEach(from => {
      const v = cells[from];
      if (!v) return;
      if (open >= 0 && out[line[open]] === v) {
        out[line[open]] = v * 2; gained += v * 2; moved = true;
        slides.push({ from, to: line[open], merged: true });
        open = -1;
      } else {
        out[line[w]] = v;
        if (line[w] !== from) moved = true;
        slides.push({ from, to: line[w], merged: false });
        open = w++;
      }
    });
  }
  return { cells: out, gained, moved, slides };
}
const bgMergeStuck = cells => ['left', 'right', 'up', 'down'].every(d => !bgMergeMove(cells, d).moved);

const BG_MERGE_COLORS = {
  2: ['#4a4038', '#faf6f0'], 4: ['#6b5747', '#faf6f0'], 8: ['#a85f30', '#fff'], 16: ['#c2703a', '#fff'], 32: ['#d9482c', '#fff'], 64: ['#b8322a', '#fff'],
  128: ['#5e7a4c', '#fff'], 256: ['#7f9a6c', '#1c1712'], 512: ['#3f7f86', '#fff'], 1024: ['#d6a934', '#1c1712'], 2048: ['#fcd34d', '#1c1712']
};
function startMergeGame(area) {
  const ui = bgFrame(area);
  const N = 4, GAP = 8, MS = 110;
  let cells, tiles, score, over, busy, reached, pending;
  let best = bgLoad('bg_merge_best_v1', 0), size = 60;

  function spawn() {
    const free = cells.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    if (!free.length) return;
    const i = free[Math.floor(Math.random() * free.length)];
    cells[i] = Math.random() < 0.9 ? 2 : 4;
    tiles[i] = makeTile(i, cells[i], true);
  }
  function reset() {
    ui.board.innerHTML = '';
    const g = document.createElement('div');
    g.id = 'bgMergeGrid';
    g.className = 'relative rounded-2xl bg-warm-900 border-2 border-warm-700';
    g.style.touchAction = 'none';
    ui.board.appendChild(g);
    cells = Array(N * N).fill(0); tiles = Array(N * N).fill(null);
    score = 0; over = false; busy = false; reached = false; pending = null;
    layout(); spawn(); spawn(); info();
  }
  const pos = i => [GAP + (i % N) * (size + GAP), GAP + Math.floor(i / N) * (size + GAP)];
  function paint(el, v) {
    const c = BG_MERGE_COLORS[v] || ['#7c5cbf', '#fff'];
    el.style.background = c[0]; el.style.color = c[1];
    el.style.fontSize = Math.round(size * (v < 100 ? 0.42 : v < 1000 ? 0.36 : v < 10000 ? 0.28 : 0.23)) + 'px';
    el.textContent = v;
  }
  function place(el, i) { const p = pos(i); el.style.width = el.style.height = size + 'px'; el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; }
  function pop(el, from) { if (el.animate) el.animate([{ transform: 'scale(' + from + ')' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' }); }
  function makeTile(i, v, isNew) {
    const el = document.createElement('div');
    el.className = 'absolute rounded-xl flex items-center justify-center font-extrabold select-none';
    el.style.transition = 'left ' + MS + 'ms ease-out, top ' + MS + 'ms ease-out';
    el.dataset.tile = v;
    place(el, i); paint(el, v);
    document.getElementById('bgMergeGrid').appendChild(el);
    if (isNew) pop(el, 0.3);
    return el;
  }
  function layout() {
    const g = document.getElementById('bgMergeGrid');
    if (!g) return;
    const side = Math.min(ui.board.clientWidth, ui.board.clientHeight, 440) - 4;
    size = Math.max(40, Math.floor((side - GAP * (N + 1)) / N));
    g.style.width = g.style.height = size * N + GAP * (N + 1) + 4 + 'px';
    g.querySelectorAll('[data-slot]').forEach(e => e.remove());
    for (let i = 0; i < N * N; i++) {
      const s = document.createElement('div');
      s.dataset.slot = i; s.className = 'absolute rounded-xl bg-warm-800';
      place(s, i); g.insertBefore(s, g.firstChild);
    }
    tiles.forEach((el, i) => { if (el) { place(el, i); paint(el, cells[i]); } });
  }
  function info() {
    ui.info.innerHTML = bgPill('Skor', score) + bgPill('🏆', Math.max(best, score)) + bgPill('🎯', reached ? '✓ 2048' : '2048');
  }
  function move(dir) {
    if (over || _bg.paused) return;
    if (busy) { pending = dir; return; }          // quick swipes: remember the last one
    const r = bgMergeMove(cells, dir);
    if (!r.moved) return;
    busy = true;
    const next = Array(N * N).fill(null), gone = [], grown = [];
    r.slides.forEach(s => {
      const el = tiles[s.from];
      place(el, s.to);
      if (s.merged) { gone.push(el); grown.push(s.to); } else next[s.to] = el;
    });
    cells = r.cells; tiles = next; score += r.gained;
    bgBeep(r.gained ? 560 : 420, 0.05, 'triangle', 0.04);
    bgLater(() => {
      gone.forEach(el => el.remove());
      grown.forEach(i => { paint(tiles[i], cells[i]); tiles[i].dataset.tile = cells[i]; pop(tiles[i], 1.18); });
      if (!reached && cells.some(v => v >= 2048)) {
        reached = true;
        bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
        bgToast(area, '🎉 2048! Devam et, rekorunu büyüt');
      }
      spawn(); info(); busy = false;
      if (bgMergeStuck(cells)) return lost();
      if (pending) { const d = pending; pending = null; move(d); }
    }, MS + 10);
  }
  function lost() {
    over = true; pending = null;
    bgBeep(160, 0.35, 'sawtooth', 0.06);
    // Revive: the six smallest tiles leave the board.
    bgOfferRevive(ui.board, () => {
      cells.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(0, 6).forEach(([, i]) => { cells[i] = 0; tiles[i].remove(); tiles[i] = null; });
      over = false;
    }, () => {
      if (score > best) { best = score; bgSave('bg_merge_best_v1', best); }
      bgReport('score', 'merge', { score });
      info();
      bgBanner(ui.board, '💥 Oyun Bitti', `Skorun: <b class="text-amber-300">${score}</b> • Rekor: ${best}`, '🔄 Tekrar Oyna', reset);
    });
  }

  // One finger stroke = one move, however long the stroke is.
  let sx = 0, sy = 0, track = false;
  bgOn(ui.board, 'pointerdown', e => { sx = e.clientX; sy = e.clientY; track = true; });
  bgOn(window, 'pointermove', e => {
    if (!track) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    track = false;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  bgOn(window, 'pointerup', () => { track = false; });
  bgOn(window, 'pointercancel', () => { track = false; });
  bgOn(window, 'keydown', e => {
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (d) { e.preventDefault(); move(d); }
  });
  ui.board.style.touchAction = 'none';
  reset();
  return { resize: layout };
}

const BREAK_GAME_STARTERS = {
  wordle: startWordleGame,
  snake: startSnakeGame,
  mines: startMinesGame,
  memory: startMemoryGame,
  xox: startXoxGame,
  four: startFourGame,
  slide: startSlideGame,
  merge: startMergeGame,
  simon: startSimonGame,
  sudoku: startSudokuGame,
  hangman: startHangmanGame,
  wordsearch: startWordSearchGame,
  bricks: startBricksGame,
  lights: startLightsGame,
  anagram: startAnagramGame,
  reaction: startReactionGame
};

function renderBreakGameList(containerEl) {
  if (!containerEl) return;
  const daily = typeof bgDailySectionHtml === 'function' ? bgDailySectionHtml() : '';
  const list = daily ? BREAK_GAMES.filter(g => g.id !== 'wordle') : BREAK_GAMES;
  containerEl.innerHTML = daily + (daily ? '<h3 class="text-xs font-extrabold text-warm-100 mb-1.5">🎮 Oyun Salonu</h3>' : '') + `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${list.map(g => `
    <button type="button" onclick="openBreakGame('${g.id}')" class="text-left p-2.5 rounded-xl bg-warm-900 border border-warm-700 hover:border-terracotta-400 active:scale-[0.98] transition flex flex-col gap-1 min-w-0">
      <div class="flex items-center justify-between gap-1">
        <span class="text-2xl leading-none">${g.icon}</span>
        <span class="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-warm-800 text-amber-300 shrink-0">${g.badge}</span>
      </div>
      <div class="text-xs font-extrabold text-warm-50 truncate">${g.name}</div>
    </button>`).join('')}</div>`;
}

function ensureBreakGameOverlay() {
  let ov = document.getElementById('breakGameOverlay');
  if (ov) return ov;
  ov = document.createElement('div');
  ov.id = 'breakGameOverlay';
  ov.className = 'fixed inset-0 z-[70] bg-warm-950 flex-col text-warm-100 select-none';
  ov.style.display = 'none';
  ov.style.touchAction = 'manipulation';
  ov.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  ov.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
  ov.innerHTML = `
    <div class="shrink-0 h-12 px-2 flex items-center gap-2 bg-warm-900 border-b border-warm-800">
      <button type="button" onclick="closeBreakGame()" class="w-9 h-9 rounded-xl bg-warm-800 hover:bg-warm-700 text-warm-100 text-base font-extrabold shrink-0" title="Oyunlardan çık">◀</button>
      <button type="button" id="breakGameHelpBtn" onclick="openGameHelp()" class="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-warm-950 text-lg font-extrabold shrink-0" title="Nasıl oynanır?" aria-label="Nasıl oynanır?">?</button>
      <span id="breakGameIcon" class="text-lg shrink-0"></span>
      <h2 id="breakGameTitle" class="flex-1 min-w-0 truncate text-sm font-extrabold text-warm-50"></h2>
      <span id="breakGameTimer" class="text-[11px] font-bold text-amber-300 font-mono-timer shrink-0"></span>
      <button type="button" onclick="restartBreakGame()" class="w-9 h-9 rounded-xl bg-warm-800 hover:bg-warm-700 text-warm-100 text-base font-extrabold shrink-0" title="Yeniden başlat">↻</button>
    </div>
    <div id="breakGameArea" class="flex-1 min-h-0 relative overflow-hidden"></div>`;
  document.body.appendChild(ov);
  return ov;
}

function _bgStart() {
  bgCleanup();
  _bg.revived = false;
  const area = document.getElementById('breakGameArea');
  area.innerHTML = '';
  const starter = BREAK_GAME_STARTERS[_bg.id];
  _bg.inst = starter ? starter(area) : null;
  // Re-layout whenever the game area changes size (rotation, window resize,
  // late font/CSS load), debounced so DOM games don't rebuild on every pixel.
  let rt = null, lastW = area.clientWidth, lastH = area.clientHeight;
  const relayout = () => {
    if (area.clientWidth === lastW && area.clientHeight === lastH) return;
    lastW = area.clientWidth; lastH = area.clientHeight;
    clearTimeout(rt);
    rt = setTimeout(() => { if (_bg.inst && _bg.inst.resize) _bg.inst.resize(); }, 100);
  };
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(relayout);
    ro.observe(area);
    _bg.cleanups.push(() => ro.disconnect());
  }
  bgOn(window, 'resize', relayout);
  _bg.cleanups.push(() => clearTimeout(rt));
  // One forced pass shortly after start, in case styles/fonts settled late.
  bgLater(() => { if (_bg.inst && _bg.inst.resize) _bg.inst.resize(); }, 150);
}

// "?" tuşu yalnızca anlatımı olan ekranda görünür (satrançta: bulmaca).
function bgSetHelp(helpId) {
  _bg.helpId = helpId;
  const b = document.getElementById('breakGameHelpBtn');
  if (b) b.style.display = window.GAME_HELP_STEPS && GAME_HELP_STEPS[helpId || _bg.id] ? '' : 'none';
}

function openBreakGame(id) {
  const meta = BREAK_GAMES.find(g => g.id === id) || BREAK_GAMES_DAILY.find(g => g.id === id) || BREAK_GAMES[0];
  const ov = ensureBreakGameOverlay();
  _bg.id = meta.id;
  document.getElementById('breakGameIcon').textContent = meta.icon;
  document.getElementById('breakGameTitle').textContent = meta.name;
  ov.style.display = 'flex';
  bgReport('open', meta.id);
  bgSetHelp(null);
  _bg.paused = false;
  // First visit: the animated "how to play" sheet comes first (js/game_help.js);
  // the game starts once it is closed.
  if (typeof gameHelpFirstRun === 'function' && gameHelpFirstRun(meta.id, () => requestAnimationFrame(_bgStart))) return;
  // Start after layout so games can measure the area's real size.
  requestAnimationFrame(_bgStart);
}

function restartBreakGame() {
  if (_bg.id) _bgStart();
}

function closeBreakGame() {
  if (typeof closeGameHelp === 'function') closeGameHelp(true);
  _bg.paused = false;
  bgCleanup();
  _bg.inst = null;
  const ov = document.getElementById('breakGameOverlay');
  if (ov) ov.style.display = 'none';
  const area = document.getElementById('breakGameArea');
  if (area) area.innerHTML = '';
}
