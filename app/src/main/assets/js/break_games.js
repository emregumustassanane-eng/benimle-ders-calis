// =========================================================================
// MOLA OYUNLARI (BREAK GAMES) — fullscreen, touch-first mini-games
// Public API: BREAK_GAMES, renderBreakGameList(el), openBreakGame(id),
//             closeBreakGame(), restartBreakGame()
// Every game draws into #breakGameArea and sizes itself from the area's real
// size, so nothing ever scrolls. All listeners/timers go through bgOn/bgEvery/
// bgLater/bgLoop so closing or restarting a game cleans everything up.
// =========================================================================

const BREAK_GAMES = [
  { id: 'wordle', name: 'Günün Kelimesi', icon: '🔤', desc: 'Her gün yeni 5 harfli kelime. 6 tahmin hakkın var!', badge: 'Günlük' },
  { id: 'snake', name: 'Piksel Yılan', icon: '🐍', desc: 'Yemleri topla, uza; duvara ve kendine çarpma.', badge: 'Arcade' },
  { id: 'mines', name: 'Mayın Tarlası', icon: '💣', desc: 'Sayılara bakarak mayınları bayrakla.', badge: 'Bulmaca' },
  { id: 'memory', name: 'Pati Hafıza', icon: '🐾', desc: 'Evcil hayvan çiftlerini en az hamlede eşleştir.', badge: 'Hafıza' },
  { id: 'xox', name: 'XOX', icon: '❌', desc: 'Yapay zekaya karşı üç taşı yan yana diz.', badge: 'vs AI' },
  { id: 'four', name: 'Dört Taş', icon: '🟠', desc: 'Sütunlara taş bırak, 4 tanesini hizala.', badge: 'vs AI' },
  { id: 'slide', name: 'Kayan Sayılar', icon: '🔢', desc: '1–15 arası karoları kaydırıp sıraya diz.', badge: 'Bulmaca' },
  { id: 'simon', name: 'Renk Sırası', icon: '🎨', desc: 'Yanan renklerin sırasını aklında tut ve tekrarla.', badge: 'Hafıza' },
  { id: 'bubbles', name: 'Zen Baloncuklar', icon: '🫧', desc: 'Süzülen baloncukları patlat, nefeslen.', badge: 'Rahatla' }
];

const _bg = { id: null, inst: null, cleanups: [], audio: null };

function bgOn(target, ev, fn, opt) {
  target.addEventListener(ev, fn, opt);
  _bg.cleanups.push(() => target.removeEventListener(ev, fn, opt));
}
function bgEvery(fn, ms) {
  const h = setInterval(fn, ms);
  _bg.cleanups.push(() => clearInterval(h));
  return h;
}
function bgLater(fn, ms) {
  const h = setTimeout(fn, ms);
  _bg.cleanups.push(() => clearTimeout(h));
  return h;
}
function bgLoop(fn) {
  let id = 0, last = performance.now();
  const step = (t) => { const dt = Math.min(50, t - last); last = t; fn(dt, t); id = requestAnimationFrame(step); };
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
const BG_WORDS = [
  'kitap', 'kalem', 'silgi', 'deniz', 'bulut', 'güneş', 'çiçek', 'dünya', 'akşam', 'sabah', 'öğlen',
  'aslan', 'tavuk', 'horoz', 'balık', 'ördek', 'köpek', 'tilki', 'geyik', 'zebra', 'koala', 'panda',
  'elmas', 'altın', 'gümüş', 'bakır', 'demir', 'çelik', 'büyük', 'küçük', 'güzel', 'temiz', 'kirli',
  'sıcak', 'soğuk', 'serin', 'beyaz', 'siyah', 'yeşil', 'ekmek', 'çorba', 'pilav', 'börek', 'kebap',
  'helva', 'lokum', 'armut', 'kiraz', 'incir', 'limon', 'kavun', 'havuç', 'biber', 'soğan', 'mısır',
  'nohut', 'şeker', 'tuzlu', 'kahve', 'sınıf', 'sınav', 'cevap', 'tahta', 'kağıt', 'dolap', 'yatak',
  'perde', 'duvar', 'bahçe', 'salon', 'orman', 'çayır', 'nehir', 'karlı', 'bahar', 'kışın', 'şubat',
  'nisan', 'mayıs', 'eylül', 'kasım', 'pazar', 'sevgi', 'hayal', 'barış', 'huzur', 'mutlu', 'üzgün',
  'cesur', 'müzik', 'şarkı', 'resim', 'sanat', 'araba', 'vapur', 'motor', 'şehir', 'sokak', 'cadde',
  'yolcu', 'zaman', 'teyze', 'torun', 'insan', 'çocuk', 'bebek', 'kadın', 'erkek', 'bilgi', 'fikir',
  'zihin', 'tenis', 'yüzme', 'fırça', 'makas', 'çanta', 'ceket', 'şapka', 'çorap', 'ekran', 'yemek',
  'içmek', 'okuma', 'yazma', 'çizim', 'kuzey', 'güney', 'yüzük', 'kolye', 'hayat', 'komşu', 'lamba',
  'gölge', 'çamur', 'roket', 'bilim', 'tarih', 'kimya', 'fizik', 'sayfa', 'satır', 'cümle', 'metin',
  'roman', 'masal', 'parti', 'pasta', 'tavla', 'yarış', 'zafer', 'tuğla', 'çimen', 'çeşme', 'çadır',
  'tatil', 'sabun', 'havlu', 'kaşık', 'çatal', 'bıçak', 'tabak', 'balon', 'yazar', 'pilot', 'asker',
  'polis', 'vatan', 'hızlı', 'yavaş', 'derin', 'geniş', 'tatlı', 'kumru', 'serçe', 'martı', 'şahin',
  'ceviz', 'badem', 'kabak', 'marul', 'dalga', 'kumul', 'liman', 'ırmak', 'burun', 'yayla', 'tarla',
  'fidan', 'dikiş', 'düğme', 'iplik', 'kumaş', 'pamuk', 'yünlü', 'gitar', 'davul', 'keman', 'ritim',
  'sahne', 'bilet', 'tüylü', 'pençe', 'kanat', 'uçmak', 'kalıp', 'kemer', 'dünür', 'yürek', 'gönül',
  'baraj', 'köprü', 'saray', 'hisar', 'mabet', 'çarşı', 'fırın', 'manav', 'kasap', 'terzi', 'saksı',
  'tablo', 'kilim', 'tarak', 'vişne', 'çilek'
];

const bgUpperTR = s => s.toLocaleUpperCase('tr-TR');

function bgTodayNum() {
  const d = new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

function bgWordForDay(n) {
  const idx = ((n * 2654435761) >>> 0) % BG_WORDS.length;
  return bgUpperTR(BG_WORDS[idx]);
}

function bgScoreGuess(guess, answer) {
  const g = [...guess], a = [...answer], res = Array(5).fill('miss'), left = {};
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

function startWordleGame(area) {
  const day = bgTodayNum();
  const answer = bgWordForDay(day);
  let st = bgLoad('bg_wordle_day_v1', null);
  if (!st || st.day !== day) st = { day, guesses: [], done: false, won: false };
  const stats = bgLoad('bg_wordle_stats_v1', { played: 0, won: 0, streak: 0, best: 0, lastWin: null, dist: [0, 0, 0, 0, 0, 0] });
  let typing = '';

  const ui = bgFrame(area);
  ui.info.innerHTML = `<span class="text-warm-300">6 denemede bul • 🟩 doğru yer • 🟧 başka yerde</span>`;

  function finish(won) {
    st.done = true; st.won = won;
    stats.played++;
    if (won) {
      stats.won++;
      stats.streak = stats.lastWin === day - 1 ? stats.streak + 1 : 1;
      stats.best = Math.max(stats.best, stats.streak);
      stats.lastWin = day;
      stats.dist[st.guesses.length - 1]++;
      bgBeep(660, 0.12); bgLater(() => bgBeep(880, 0.2), 130);
    } else {
      stats.streak = 0;
      bgBeep(220, 0.3, 'triangle');
    }
    bgSave('bg_wordle_stats_v1', stats);
  }

  function submit() {
    if (st.done) return;
    if ([...typing].length !== 5) { bgToast(area, 'Kelime 5 harfli olmalı'); return; }
    st.guesses.push(typing);
    typing = '';
    if (st.guesses[st.guesses.length - 1] === answer) finish(true);
    else if (st.guesses.length >= 6) finish(false);
    bgSave('bg_wordle_day_v1', st);
    render();
  }

  function press(k) {
    if (st.done) return;
    if (k === 'ENTER') return submit();
    if (k === 'DEL') { typing = [...typing].slice(0, -1).join(''); render(); return; }
    if ([...typing].length < 5) { typing += k; bgBeep(520, 0.04, 'square', 0.03); render(); }
  }

  function keyStates() {
    const rank = { miss: 1, near: 2, hit: 3 }, m = {};
    st.guesses.forEach(g => bgScoreGuess(g, answer).forEach((r, i) => {
      const ch = [...g][i];
      if (!m[ch] || rank[r] > rank[m[ch]]) m[ch] = r;
    }));
    return m;
  }

  function msToMidnight() {
    const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const s = Math.max(0, Math.floor((t - n) / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':');
  }

  function render() {
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const gap = 6;
    const tile = Math.max(28, Math.floor(Math.min((bw - gap * 4) / 5, (bh - gap * 5) / 6, 60)));
    let rows = '';
    for (let r = 0; r < 6; r++) {
      const g = st.guesses[r];
      const letters = g ? [...g] : (r === st.guesses.length && !st.done ? [...typing] : []);
      const res = g ? bgScoreGuess(g, answer) : null;
      let cells = '';
      for (let c = 0; c < 5; c++) {
        const ch = letters[c] || '';
        const cls = res ? BG_TILE_CLS[res[c]] : (ch ? BG_TILE_CLS.typed : BG_TILE_CLS.empty);
        cells += `<div class="flex items-center justify-center rounded-lg border-2 font-extrabold ${cls}" style="width:${tile}px;height:${tile}px;font-size:${Math.round(tile * 0.5)}px">${ch}</div>`;
      }
      rows += `<div class="flex" style="gap:${gap}px">${cells}</div>`;
    }
    ui.board.innerHTML = `<div class="flex flex-col" style="gap:${gap}px">${rows}</div>`;

    if (st.done) {
      const winPct = stats.played ? Math.round(stats.won / stats.played * 100) : 0;
      ui.ctrl.innerHTML = `
        <div class="rounded-2xl bg-warm-900 border border-warm-700 p-3 text-center">
          <div class="text-sm font-extrabold ${st.won ? 'text-sage-300' : 'text-rose-300'}">${st.won ? `🎉 Tebrikler! ${st.guesses.length}/6 denemede buldun` : `Kelime: <span class="text-amber-300">${answer}</span>`}</div>
          <div class="mt-2 grid grid-cols-4 gap-1 text-[10px] text-warm-300">
            <div><div class="text-base font-extrabold text-warm-50">${stats.played}</div>Oynanan</div>
            <div><div class="text-base font-extrabold text-warm-50">%${winPct}</div>Kazanma</div>
            <div><div class="text-base font-extrabold text-warm-50">${stats.streak}</div>Seri</div>
            <div><div class="text-base font-extrabold text-warm-50">${stats.best}</div>En İyi</div>
          </div>
          <div class="mt-2 text-[11px] text-warm-300">Yeni kelimeye kalan: <b id="bgWordleCountdown" class="font-mono-timer text-amber-300">${msToMidnight()}</b></div>
        </div>`;
      return;
    }

    const ks = keyStates();
    const rowsK = [
      ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
      ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'DEL']
    ];
    ui.ctrl.innerHTML = `<div class="flex flex-col gap-1.5">${rowsK.map(row => `
      <div class="flex gap-1">${row.map(k => {
        const wide = k === 'ENTER' || k === 'DEL';
        const label = k === 'ENTER' ? '✓' : (k === 'DEL' ? '⌫' : k);
        const cls = wide ? 'bg-terracotta-600 text-white' : BG_KEY_CLS[ks[k] || 'none'];
        return `<button type="button" data-k="${k}" class="${wide ? 'flex-[1.5]' : 'flex-1'} h-11 rounded-lg text-sm font-extrabold active:scale-95 transition ${cls}">${label}</button>`;
      }).join('')}</div>`).join('')}</div>`;
    ui.ctrl.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => press(b.dataset.k); });
  }

  bgOn(window, 'keydown', e => {
    if (e.key === 'Enter') press('ENTER');
    else if (e.key === 'Backspace') press('DEL');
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
  let best = bgLoad('bg_snake_best_v1', 0);
  const canvas = document.createElement('canvas');
  canvas.className = 'rounded-xl border-2 border-warm-700';
  canvas.style.touchAction = 'none';
  ui.board.appendChild(canvas);
  let ctx;

  ui.ctrl.innerHTML = `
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

  function layout() {
    const bw = ui.board.clientWidth - 4, bh = ui.board.clientHeight - 4;
    // Grid height can only change before the first move (it would break a running game).
    let needReset = !snake;
    if (!started) {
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
    draw();
  }

  function placeFood() {
    do { food = [Math.floor(Math.random() * COLS), Math.floor(Math.random() * rows)]; }
    while (snake.some(s => s[0] === food[0] && s[1] === food[1]));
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
    schedule();
  }

  function schedule() {
    if (tickH) clearTimeout(tickH);
    tickH = bgLater(step, speed);
  }

  function step() {
    if (!alive) return;
    if (queue.length) dir = queue.shift();
    const [dx, dy] = DIRS[dir];
    const head = [snake[0][0] + dx, snake[0][1] + dy];
    if (head[0] < 0 || head[1] < 0 || head[0] >= COLS || head[1] >= rows || snake.some(s => s[0] === head[0] && s[1] === head[1])) {
      alive = false;
      bgBeep(160, 0.35, 'sawtooth', 0.06);
      if (score > best) { best = score; bgSave('bg_snake_best_v1', best); }
      updateInfo(); draw();
      bgBanner(ui.board, '💥 Oyun Bitti', `Skorun: <b class="text-amber-300">${score}</b> • Rekor: ${best}`, '🔄 Tekrar Oyna', reset);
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
      ctx.fillText('Başlamak için bir yöne kaydır', W / 2, H / 2);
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
      plant(x, y); firstTap = false;
      timerH = bgEvery(() => { if (!over) { seconds++; const el = document.getElementById('bgMineTime'); if (el) el.textContent = seconds + ' sn'; } }, 1000);
    }
    if (c.mine) {
      over = true; c.boom = true;
      grid.forEach(row => row.forEach(k => { if (k.mine) k.open = true; }));
      bgBeep(120, 0.4, 'sawtooth', 0.07);
      render();
      bgBanner(ui.board, '💥 Mayına bastın!', `${seconds} saniye dayandın.`, '🔄 Yeni Oyun', reset);
      return;
    }
    open(x, y); bgBeep(480, 0.04, 'triangle', 0.04);
    if (revealedCount === C * R - M) {
      over = true;
      const best = bgLoad('bg_mines_best_v1', null);
      if (!best || seconds < best) bgSave('bg_mines_best_v1', seconds);
      render();
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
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
  let diff = bgLoad('bg_xox_diff_v1', 'hard');
  const score = bgLoad('bg_xox_score_v1', { w: 0, l: 0, d: 0 });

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
    if (diff === 'easy' && Math.random() < 0.55) i = empty[Math.floor(Math.random() * empty.length)];
    else i = minimax(board.slice(), 'O').i;
    board[i] = 'O'; bgBeep(440, 0.06, 'triangle', 0.04);
    check();
    if (!over) turn = 'X';
    render();
  }

  function check() {
    const w = winner(board);
    if (!w) return;
    over = true; winLine = w.line;
    if (w.p === 'X') { score.w++; bgBeep(780, 0.15); }
    else if (w.p === 'O') { score.l++; bgBeep(200, 0.3, 'sawtooth', 0.05); }
    else score.d++;
    bgSave('bg_xox_score_v1', score);
    const title = w.p === 'X' ? '🎉 Kazandın!' : (w.p === 'O' ? '🤖 Yapay zeka kazandı' : '🤝 Berabere');
    bgLater(() => bgBanner(ui.board, title, `Sen ${score.w} – ${score.l} AI • ${score.d} beraberlik`, '▶ Yeni Tur', reset), 450);
  }

  function reset() {
    board = Array(9).fill(null); over = false; winLine = [];
    playerStarts = !playerStarts;
    turn = playerStarts ? 'X' : 'O';
    render();
    if (turn === 'O') bgLater(aiMove, 450);
  }

  function play(i) {
    if (over || turn !== 'X' || board[i]) return;
    board[i] = 'X'; bgBeep(620, 0.06, 'triangle', 0.04);
    check();
    if (!over) { turn = 'O'; bgLater(aiMove, 380); }
    render();
  }

  function render() {
    ui.info.innerHTML = bgPill('Sen (X)', score.w) + bgPill('AI (O)', score.l) + bgPill('🤝', score.d) +
      `<span class="text-warm-300">${over ? '' : (turn === 'X' ? 'Sıra sende' : 'AI düşünüyor…')}</span>`;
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
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-diff="easy" class="h-11 rounded-xl text-sm font-extrabold ${diff === 'easy' ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-200'}">😊 Kolay</button>
        <button type="button" data-diff="hard" class="h-11 rounded-xl text-sm font-extrabold ${diff === 'hard' ? 'bg-terracotta-600 text-white' : 'bg-warm-800 text-warm-200'}">🧠 Usta</button>
      </div>`;
    ui.ctrl.querySelectorAll('[data-diff]').forEach(b => { b.onclick = () => { diff = b.dataset.diff; bgSave('bg_xox_diff_v1', diff); render(); }; });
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
      if (w.p === 1) score.w++; else score.l++;
      bgSave('bg_four_score_v1', score);
      bgLater(() => bgBanner(ui.board, w.p === 1 ? '🎉 Kazandın!' : '🤖 Yapay zeka kazandı', `Skor: Sen ${score.w} – ${score.l} AI`, '▶ Yeni Tur', reset), 500);
    } else if (b.every(Boolean)) {
      over = true;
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
      if (lvl > best) { best = lvl; bgSave('bg_simon_best_v1', best); }
      bgLater(() => bgBeep(150, 0.4, 'sawtooth', 0.06), 230);
      bgBanner(ui.board, '❌ Sıra karıştı!', `Ulaştığın seviye: <b class="text-amber-300">${lvl}</b> • Rekor: ${best}`, '▶ Tekrar Başla', () => { reset(); nextRound(); });
      render();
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
// 9. ZEN BALONCUKLAR
// =========================================================================
function startBubblesGame(area) {
  const ui = bgFrame(area);
  const canvas = document.createElement('canvas');
  canvas.className = 'rounded-2xl border-2 border-warm-800';
  canvas.style.touchAction = 'none';
  ui.board.appendChild(canvas);
  const COLORS = ['#DDA986', '#BFD0AC', '#E0BEB8', '#7CCBF2', '#FCD34D', '#D29D94'];
  let ctx, W = 300, H = 400, bubbles = [], parts = [], popped = bgLoad('bg_bubbles_total_v1', 0), session = 0, spawnT = 0;

  function layout() {
    W = Math.max(200, ui.board.clientWidth - 4);
    H = Math.max(200, ui.board.clientHeight - 4);
    ctx = bgFitCanvas(canvas, W, H);
    ctx.imageSmoothingEnabled = true;
  }

  function info() {
    ui.info.innerHTML = bgPill('🫧 Bu mola', session) + bgPill('✨ Toplam', popped) + `<span class="text-warm-400">Acele yok, nefes al…</span>`;
  }

  function spawn() {
    const r = 14 + Math.random() * 22;
    bubbles.push({ x: r + Math.random() * (W - 2 * r), y: H + r, r, vy: 0.25 + Math.random() * 0.35, ph: Math.random() * 6.28, col: COLORS[Math.floor(Math.random() * COLORS.length)] });
  }

  function pop(px, py) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      if ((px - b.x) ** 2 + (py - b.y) ** 2 <= (b.r + 6) ** 2) {
        bubbles.splice(i, 1);
        for (let k = 0; k < 10; k++) {
          const a = k / 10 * Math.PI * 2;
          parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, life: 1, col: b.col });
        }
        session++; popped++;
        bgSave('bg_bubbles_total_v1', popped);
        bgBeep(500 + (40 - b.r) * 18, 0.09, 'sine', 0.07);
        info();
        return;
      }
    }
  }

  bgOn(canvas, 'pointerdown', e => {
    const rc = canvas.getBoundingClientRect();
    pop(e.clientX - rc.left, e.clientY - rc.top);
  });

  bgLoop((dt, t) => {
    spawnT += dt;
    if (spawnT > 650 && bubbles.length < 18) { spawnT = 0; spawn(); }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1C2416'); g.addColorStop(1, '#2A2420');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    bubbles.forEach(b => { b.y -= b.vy * dt * 0.06; b.ph += dt * 0.002; });
    bubbles = bubbles.filter(b => b.y > -b.r);
    bubbles.forEach(b => {
      const x = b.x + Math.sin(b.ph) * 6;
      ctx.globalAlpha = 0.28; ctx.fillStyle = b.col;
      ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = b.col; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.fillStyle = '#F7F3EC';
      ctx.beginPath(); ctx.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.18, 0, Math.PI * 2); ctx.fill();
      b.drawX = x;
    });
    parts.forEach(p => { p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06; p.life -= dt * 0.002; });
    parts = parts.filter(p => p.life > 0);
    parts.forEach(p => { ctx.globalAlpha = p.life; ctx.fillStyle = p.col; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); });
    ctx.globalAlpha = 1;
  });

  ui.ctrl.innerHTML = `<div class="text-center text-[11px] text-warm-400 py-1">Baloncuklara dokun • 4 saniye nefes al, 4 saniye ver 🌿</div>`;
  layout(); info();
  for (let i = 0; i < 6; i++) { spawn(); bubbles[i].y = H * (0.3 + Math.random() * 0.7); }
  return { resize: layout };
}

// =========================================================================
// HUB: list rendering + fullscreen overlay management
// =========================================================================
const BREAK_GAME_STARTERS = {
  wordle: startWordleGame,
  snake: startSnakeGame,
  mines: startMinesGame,
  memory: startMemoryGame,
  xox: startXoxGame,
  four: startFourGame,
  slide: startSlideGame,
  simon: startSimonGame,
  bubbles: startBubblesGame
};

function renderBreakGameList(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${BREAK_GAMES.map(g => `
    <button type="button" onclick="openBreakGame('${g.id}')" class="text-left p-2.5 rounded-xl bg-warm-900 border border-warm-700 hover:border-terracotta-400 active:scale-[0.98] transition flex flex-col gap-1 min-w-0">
      <div class="flex items-center justify-between gap-1">
        <span class="text-2xl leading-none">${g.icon}</span>
        <span class="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-warm-800 text-amber-300 shrink-0">${g.badge}</span>
      </div>
      <div class="text-xs font-extrabold text-warm-50 truncate">${g.name}</div>
      <div class="text-[10px] leading-snug text-warm-400 line-clamp-2">${g.desc}</div>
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

function openBreakGame(id) {
  const meta = BREAK_GAMES.find(g => g.id === id) || BREAK_GAMES[0];
  const ov = ensureBreakGameOverlay();
  _bg.id = meta.id;
  document.getElementById('breakGameIcon').textContent = meta.icon;
  document.getElementById('breakGameTitle').textContent = meta.name;
  ov.style.display = 'flex';
  // Start after layout so games can measure the area's real size.
  requestAnimationFrame(_bgStart);
}

function restartBreakGame() {
  if (_bg.id) _bgStart();
}

function closeBreakGame() {
  bgCleanup();
  _bg.inst = null;
  const ov = document.getElementById('breakGameOverlay');
  if (ov) ov.style.display = 'none';
  const area = document.getElementById('breakGameArea');
  if (area) area.innerHTML = '';
}
