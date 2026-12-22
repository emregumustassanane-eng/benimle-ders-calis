// =========================================================================
// HARF ÇARKI — günlük çapraz kelime bulmacası
//  Bulmacalar önceden üretilir ve doğrulanır (tools/i18n_mt/build_wheel.py →
//  js/wheel/<kod>.js): her kelime çarktaki harflerle yazılabilir.
//  Biçim: [harfler, [[kelime, x, y, yön(0 yatay, 1 dikey)]...], [bonus kelimeler]]
// =========================================================================
const hasWheel = () => !!(window.BG_WHEEL && BG_WHEEL.lang === APP_LANG && BG_WHEEL.p.length);
const bgWheelPuzzle = () => BG_WHEEL.p[((bgTodayNum() % BG_WHEEL.p.length) + BG_WHEEL.p.length) % BG_WHEEL.p.length];
const bgWheelKey = () => 'bg_wheel_v1_' + APP_LANG;
function bgWheelState() {
  const s = bgLoad(bgWheelKey(), null);
  return s && s.day === bgTodayNum() ? s : { day: bgTodayNum(), found: [], bonus: [], hints: [], done: false };
}

function startWheelGame(area) {
  if (!bgDailyUnlocked()) return bgDailyLockScreen(area);
  const RTL = bgPackRtl();
  const up = w => bgUpperW(w);
  const [letters, words, bonus] = bgWheelPuzzle();
  const st = bgWheelState();
  const save = () => bgSave(bgWheelKey(), st);
  const ui = bgFrame(area);
  let order = [...letters].map((ch, i) => i), sel = [], dragging = false, moved = false, msg = '';
  const L = [...letters];

  const cells = {}; // "x,y" -> { ch, w: [kelimeler] }
  let cols = 0, rows = 0;
  words.forEach(([w, x, y, d]) => [...w].forEach((ch, i) => {
    const cx = x + (d ? 0 : i), cy = y + (d ? i : 0), k = cx + ',' + cy;
    (cells[k] = cells[k] || { ch, x: cx, y: cy, w: [] }).w.push(w);
    cols = Math.max(cols, cx + 1); rows = Math.max(rows, cy + 1);
  }));
  const isOpen = c => st.done || st.hints.includes(c.x + ',' + c.y) || c.w.some(w => st.found.includes(w));

  // Bütün harfleri açılan kelime bulunmuş sayılır; hepsi bulununca oyun biter.
  function settle() {
    words.forEach(([w]) => { if (!st.found.includes(w) && Object.values(cells).filter(c => c.w.includes(w)).every(isOpen)) st.found.push(w); });
    if (!st.done && st.found.length === words.length) {
      st.done = true; save();
      bgBeep(660, 0.12); bgLater(() => bgBeep(990, 0.2), 140);
      bgReport('win', 'wheel', { hints: st.hints.length, bonus: st.bonus.length });
      bgLater(finish, 700);
    }
    save();
  }
  function finish() {
    bgBanner(ui.board, '🎉 Bulmaca tamam!', `${words.length} kelime • ⭐ ${st.bonus.length} bonus<br>Yarın yeni bulmaca seni bekliyor.`, null, null);
  }

  function submit() {
    const w = sel.map(i => L[i]).join('');
    sel = [];
    if ([...w].length < 2) { render(); return; }
    if (words.some(x => x[0] === w)) {
      if (st.found.includes(w)) msg = 'Bunu zaten buldun';
      else { st.found.push(w); msg = '✅'; bgBeep(660, 0.08); bgLater(() => bgBeep(880, 0.1), 90); settle(); }
    } else if (bonus.includes(w)) {
      if (st.bonus.includes(w)) msg = 'Bunu zaten buldun';
      else { st.bonus.push(w); msg = '⭐ Bonus kelime!'; bgBeep(760, 0.1); save(); }
    } else { msg = 'Olmadı, tekrar dene'; bgBeep(210, 0.12, 'triangle', 0.05); }
    render();
  }

  function hint() {
    if (st.done) return;
    const left = Object.values(cells).filter(c => !isOpen(c));
    if (!left.length) return;
    const c = left[Math.floor(Math.random() * left.length)];
    st.hints.push(c.x + ',' + c.y);
    bgBeep(540, 0.08, 'triangle', 0.05);
    settle(); render();
  }

  const add = i => {
    if (sel.length > 1 && sel[sel.length - 2] === i) { sel.pop(); return true; } // geri kaydırınca son harf bırakılır
    if (sel.includes(i)) return false;
    sel.push(i); bgBeep(420 + sel.length * 45, 0.04, 'triangle', 0.04);
    return true;
  };

  function render() {
    const banner = ui.board.querySelector('.bg-banner');
    ui.info.innerHTML = bgPill('🧩', st.found.length + ' / ' + words.length) + bgPill('⭐ Bonus', st.bonus.length) + bgPill('💡', st.hints.length);
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const R = Math.min(112, Math.max(84, Math.floor(bh * 0.21)));
    const s = Math.min(46, Math.floor((bw - 8) / cols), Math.floor((bh - R * 2 - 52) / rows));
    const grid = Object.values(cells).map(c => {
      const open = isOpen(c), x = RTL ? cols - 1 - c.x : c.x;
      return `<div data-no-i18n class="absolute flex items-center justify-center rounded-md font-extrabold ${open ? 'bg-sage-600 text-white' : 'bg-warm-800 border border-warm-600'}" style="left:${x * s + 1}px;top:${c.y * s + 1}px;width:${s - 2}px;height:${s - 2}px;font-size:${Math.floor(s * 0.52)}px">${open ? up(c.ch) : ''}</div>`;
    }).join('');
    const n = L.length, lr = Math.min(26, Math.floor(R * (n > 8 ? 0.21 : 0.25))), rad = R - lr - 6;
    const pos = {};
    order.forEach((li, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / n; pos[li] = [R + Math.cos(a) * rad, R + Math.sin(a) * rad]; });
    const word = sel.map(i => up(L[i])).join('');
    ui.board.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-between">
      <div class="relative" style="width:${cols * s}px;height:${rows * s}px">${grid}</div>
      <div class="h-9 flex items-center justify-center">${word
        ? `<span data-no-i18n class="px-4 py-1 rounded-full bg-terracotta-600 text-white text-base font-extrabold">${word}</span>`
        : `<span class="text-xs font-bold text-warm-300">${msg}</span>`}</div>
      <div data-r="wheel" class="relative rounded-full bg-warm-900 border-2 border-warm-700" style="width:${R * 2}px;height:${R * 2}px;touch-action:none;box-sizing:content-box">
        <svg class="absolute inset-0 pointer-events-none" width="${R * 2}" height="${R * 2}"><polyline points="${sel.map(i => pos[i].join(',')).join(' ')}" fill="none" stroke="#C2703D" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        ${L.map((ch, i) => `<div data-l="${i}" data-no-i18n class="absolute flex items-center justify-center rounded-full font-extrabold ${sel.includes(i) ? 'bg-terracotta-600 text-white' : 'text-warm-50'}" style="left:${pos[i][0] - lr}px;top:${pos[i][1] - lr}px;width:${lr * 2}px;height:${lr * 2}px;font-size:${Math.floor(lr * 1.05)}px">${up(ch)}</div>`).join('')}
      </div></div>`;
    if (banner) ui.board.appendChild(banner);
    const btn = (r, t, cls) => `<button type="button" data-r="${r}" class="h-11 rounded-xl text-sm font-extrabold ${cls}">${t}</button>`;
    ui.ctrl.innerHTML = st.done ? '' : `<div class="grid grid-cols-3 gap-2">${btn('mix', '🔀 Karıştır', 'bg-warm-800 text-warm-100')}${btn('hint', '💡 İpucu', 'bg-warm-800 text-warm-100')}${btn('ok', '✓ Onayla', sel.length > 1 ? 'bg-sage-600 text-white' : 'bg-warm-800 text-warm-400')}</div>`;
    const on = (r, fn) => { const b = ui.ctrl.querySelector(`[data-r="${r}"]`); if (b) b.onclick = fn; };
    on('mix', () => { sel = []; msg = ''; order.sort(() => Math.random() - 0.5); render(); });
    on('hint', hint);
    on('ok', submit);
    wheelBox = { R, lr, pos };
  }
  let wheelBox;

  const hitLetter = e => {
    const w = ui.board.querySelector('[data-r="wheel"]');
    if (!w) return -1;
    const r = w.getBoundingClientRect(), x = e.clientX - r.left - 2, y = e.clientY - r.top - 2;
    return L.findIndex((ch, i) => Math.hypot(wheelBox.pos[i][0] - x, wheelBox.pos[i][1] - y) <= wheelBox.lr + 2);
  };
  bgOn(ui.board, 'pointerdown', e => {
    if (st.done) return;
    const i = hitLetter(e);
    if (i < 0) return;
    e.preventDefault();
    msg = ''; dragging = true; moved = false;
    if (add(i)) render();
  });
  bgOn(window, 'pointermove', e => {
    if (!dragging) return;
    // Hızlı kaydırmada ara noktalar tek olayda birleşir; hepsine bakılır.
    const pts = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    let dirty = false;
    (pts.length ? pts : [e]).forEach(q => {
      const i = hitLetter(q);
      if (i < 0 || i === sel[sel.length - 1]) return;
      if (!moved && sel.length > 1) sel = sel.slice(-1); // yarım dokunma seçimi yerine yeni kaydırma
      moved = true;
      if (add(i)) dirty = true;
    });
    if (dirty) render();
  });
  const end = () => { if (!dragging) return; dragging = false; if (moved) submit(); };
  bgOn(window, 'pointerup', end);
  bgOn(window, 'pointercancel', end);

  render();
  if (st.done) finish();
  return { resize: render };
}
