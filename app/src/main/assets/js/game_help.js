// =========================================================================
// NASIL OYNANIR? — her oyun için animasyonlu anlatım
//  - Oyun ilk kez açıldığında kendiliğinden gösterilir (gameHelpFirstRun),
//    oyun ancak kapatılınca başlar.
//  - Oyun ekranının sol üstündeki "?" tuşu: openGameHelp(). Açıkken oyun
//    duraklar (_bg.paused, js/break_games.js).
//  - Animasyonlar kodla çizilir: her adım bir sahne fonksiyonudur, sahne
//    260x170 px'lik bir alana DOM öğeleri koyar ve zaman çizelgesiyle oynatır.
//  - Metinler Türkçe yazılır; diğer diller js/i18n.js ile çevrilir.
// =========================================================================
(function () {
  const SEEN_KEY = 'bdc_game_help_seen_v1';
  const W = 260, H = 170;
  const isTR = () => typeof APP_LANG === 'undefined' || APP_LANG === 'tr';
  const C = {
    bg: '#1c1712', panel: '#2a2420', cell: '#3d332a', line: '#5c4c36', text: '#faf6f0', dim: '#a8977c',
    amber: '#fcd34d', green: '#4ade80', greenD: '#3f7a3a', yellow: '#d6a934', gray: '#4a4038', red: '#f43f5e', sky: '#38bdf8'
  };

  function seenAll() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function markSeen(id) { const s = seenAll(); s[id] = 1; try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch (e) {} }

  function injectCss() {
    if (document.getElementById('ghStyle')) return;
    const s = document.createElement('style');
    s.id = 'ghStyle';
    s.textContent = `
#ghOverlay{position:fixed;inset:0;z-index:120;background:rgba(10,8,6,.82);display:flex;align-items:center;justify-content:center;padding:16px;animation:ghFade .2s ease both}
.gh-card{width:100%;max-width:340px;background:${C.panel};border:1px solid ${C.line};border-radius:22px;padding:14px;color:${C.text};box-shadow:0 20px 50px rgba(0,0,0,.5);animation:ghUp .28s cubic-bezier(.2,.9,.3,1.2) both}
.gh-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.gh-ico{font-size:28px;line-height:1}
.gh-sub{font-size:10px;font-weight:800;letter-spacing:.06em;color:${C.amber};text-transform:uppercase}
.gh-title{font-size:15px;font-weight:800}
.gh-x{margin-left:auto;width:34px;height:34px;border-radius:12px;background:${C.cell};color:${C.text};font-weight:800;font-size:15px;border:0}
#ghStage{position:relative;width:${W}px;height:${H}px;margin:0 auto;overflow:hidden;border-radius:16px;background:${C.bg};border:1px solid ${C.line}}
.gh-cap{min-height:54px;margin:10px 2px 6px;font-size:13px;line-height:1.45;color:#eadfcd;text-align:center}
.gh-cap b{color:${C.amber}}
.gh-dots{display:flex;justify-content:center;gap:6px;margin-bottom:10px}
.gh-dot{width:8px;height:8px;border-radius:99px;background:${C.line};border:0;padding:0;transition:all .2s}
.gh-dot.on{width:22px;background:${C.amber}}
.gh-btns{display:grid;grid-template-columns:1fr 1.6fr;gap:8px}
.gh-btn{height:44px;border-radius:14px;font-weight:800;font-size:14px;border:0;color:${C.text};background:${C.cell}}
.gh-btn.pri{background:#a85f30;color:#fff}
.gh-btn:disabled{opacity:.35}
.gh-top{display:block;width:100%;height:40px;margin-bottom:10px;border-radius:14px;border:1px solid #7f9a6c;background:#4f6342;color:#fff;font-size:13px;font-weight:800}
.gh-a{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-weight:800;color:${C.text};transition:all .25s ease;font-family:inherit}
.gh-hand{position:absolute;left:0;top:0;font-size:30px;line-height:1;z-index:30;pointer-events:none;transition:transform .5s cubic-bezier(.4,0,.2,1),opacity .2s;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
.gh-hand>span{display:block;transition:transform .12s}
.gh-hand.down>span{transform:scale(.78)}
.gh-rip{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid rgba(255,255,255,.85);z-index:29;pointer-events:none;animation:ghRip .5s ease-out forwards}
.gh-pop{animation:ghPop .35s ease-out both}
.gh-flip{animation:ghFlip .45s ease both}
.gh-shake{animation:ghShake .3s ease 2}
.gh-in{animation:ghIn .3s ease both}
.gh-float{animation:ghFloat 1s ease-out forwards}
@keyframes ghFade{from{opacity:0}to{opacity:1}}
@keyframes ghUp{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}
@keyframes ghRip{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
@keyframes ghPop{0%{transform:scale(.2);opacity:0}70%{transform:scale(1.15);opacity:1}100%{transform:scale(1);opacity:1}}
@keyframes ghFlip{0%{transform:rotateX(0)}50%{transform:rotateX(90deg)}100%{transform:rotateX(0)}}
@keyframes ghShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes ghIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes ghFloat{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-26px)}}`;
    document.head.appendChild(s);
  }

  // ------------------------------------------------------------ scene kit
  const st = { timers: [], id: null, steps: null, step: 0, onDone: null, midGame: false };
  function clearTimers() { st.timers.splice(0).forEach(clearTimeout); }

  function kit(stage) {
    let t = 0;
    const K = {
      get t() { return t; },
      at(ms, fn) { st.timers.push(setTimeout(fn, ms)); },
      q(dt, fn) { t += dt; const tt = t; K.at(tt, fn); },        // cumulative timeline
      wait(dt) { t += dt; },
      box(x, y, w, h, style, html) {
        const d = document.createElement('div');
        d.className = 'gh-a';
        d.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;` + (style || '');
        if (html != null) d.innerHTML = html;
        stage.appendChild(d);
        return d;
      },
      label(x, y, w, html, style) { return K.box(x, y, w, 18, 'font-size:11px;' + (style || ''), html); },
      grid(cols, rows, size, gap, ox, oy, style) {
        const cells = [];
        for (let r = 0; r < rows; r++) {
          cells.push([]);
          for (let c = 0; c < cols; c++) cells[r].push(K.box(ox + c * (size + gap), oy + r * (size + gap), size, size, `border-radius:${Math.round(size / 5)}px;background:${C.cell};` + (style || '')));
        }
        return { cells, cx: c => ox + c * (size + gap) + size / 2, cy: r => oy + r * (size + gap) + size / 2, at: (c, r) => cells[r][c] };
      },
      ripple(x, y) { const r = document.createElement('div'); r.className = 'gh-rip'; r.style.left = x + 'px'; r.style.top = y + 'px'; stage.appendChild(r); setTimeout(() => r.remove(), 520); },
      pop(el) { el.classList.remove('gh-pop'); void el.offsetWidth; el.classList.add('gh-pop'); },
      cls(el, c) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); },
      floatText(x, y, html, color) { const d = K.box(x - 40, y - 10, 80, 20, `font-size:13px;color:${color || C.amber};z-index:25`, html); d.classList.add('gh-float'); setTimeout(() => d.remove(), 1000); },
      hand(x, y) {
        const h = document.createElement('div');
        h.className = 'gh-hand';
        h.innerHTML = '<span>👆</span>';
        stage.appendChild(h);
        const H_ = {
          x, y,
          to(nx, ny, ms) { H_.x = nx; H_.y = ny; h.style.transitionDuration = (ms == null ? 500 : ms) + 'ms, 200ms'; h.style.transform = `translate(${nx - 13}px,${ny - 1}px)`; },
          press() { h.classList.add('down'); },
          release() { h.classList.remove('down'); },
          tapNow() { K.ripple(H_.x, H_.y); h.classList.add('down'); setTimeout(() => h.classList.remove('down'), 160); },
          hide() { h.style.opacity = '0'; }, show() { h.style.opacity = '1'; }
        };
        H_.to(x, y, 0);
        return H_;
      },
      // Move the hand to (x,y), tap, run fn. Advances the timeline.
      tap(hand, x, y, fn, move) {
        const m = move == null ? 520 : move;
        K.q(0, () => hand.to(x, y, m));
        K.q(m + 60, () => { hand.tapNow(); if (fn) fn(); });
        K.wait(380);
      },
      // Drag the hand through points; onPoint(i) fires when each point is reached.
      drag(hand, pts, per, onPoint) {
        K.q(0, () => hand.to(pts[0][0], pts[0][1], 450));
        K.q(480, () => { hand.press(); if (onPoint) onPoint(0); });
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i];
          K.q(i === 1 ? 120 : per, () => hand.to(p[0], p[1], per));
          const ii = i;
          K.at(t + per, () => { if (onPoint) onPoint(ii); });
        }
        K.q(per + 80, () => hand.release());
        K.wait(250);
      }
    };
    return K;
  }

  const piece = (bg, size, extra) => `width:${size}px;height:${size}px;border-radius:50%;background:${bg};` + (extra || '');
  const T = s => (typeof tr === 'function' ? tr(s) : s);

  // ------------------------------------------------------------ shared scenes
  function sceneSnake(K, plan) {
    const S = 13, COLS = 19, ROWS = 12, ox = 6, oy = 7;
    K.box(ox - 2, oy - 2, COLS * S + 4, ROWS * S + 4, `border:2px solid ${C.line};border-radius:8px;background:#15110d`);
    let snake = plan.snake.map(p => p.slice());
    let dir = plan.dir;
    const food = plan.food ? plan.food.slice() : null;
    let foodEl = food ? K.box(ox + food[0] * S, oy + food[1] * S, S, S, 'font-size:11px', '🍎') : null;
    let segs = [];
    const draw = (dead) => {
      segs.forEach(e => e.remove());
      segs = snake.map((p, i) => K.box(ox + p[0] * S + 1, oy + p[1] * S + 1, S - 2, S - 2, `border-radius:3px;transition:none;background:${dead ? C.red : (i === 0 ? '#86efac' : '#22c55e')}`));
    };
    draw();
    const hand = K.hand(W - 40, H - 30);
    hand.hide();
    const D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
    const tick = 170;
    for (let i = 1; i <= plan.ticks; i++) {
      const turn = plan.turns[i];
      if (turn) {
        // Swipe gesture shortly before the turn.
        K.at(i * tick - 420, () => {
          const cx = 190, cy = 95, v = D[turn];
          hand.show(); hand.to(cx - v[0] * 26, cy - v[1] * 26, 0);
          setTimeout(() => { hand.press(); hand.to(cx + v[0] * 26, cy + v[1] * 26, 260); }, 40);
          setTimeout(() => { hand.release(); hand.hide(); }, 340);
        });
      }
      K.at(i * tick, () => {
        if (turn) dir = turn;
        const v = D[dir];
        const head = [snake[0][0] + v[0], snake[0][1] + v[1]];
        if (head[0] < 0 || head[1] < 0 || head[0] >= COLS || head[1] >= ROWS) { draw(true); K.floatText(W / 2, H / 2, '💥', C.red); return; }
        snake.unshift(head);
        if (food && head[0] === food[0] && head[1] === food[1]) {
          K.floatText(ox + head[0] * S, oy + head[1] * S, '+1');
          if (foodEl) { foodEl.remove(); foodEl = null; }
        } else snake.pop();
        draw();
      });
    }
    K.wait(plan.ticks * tick + 400);
  }

  function sceneWordSearch(K, daily) {
    const rowsTR = ['KALEMZ', 'DTYOPİ', 'BENUCR', 'HÇRSFA', 'GVÖSÜN'];
    const rowsEN = ['PENCIL', 'BXTRAW', 'MOQZEH', 'JUOAVN', 'FGDKLS'];
    const rows = isTR() ? rowsTR : rowsEN;
    const w1 = isTR() ? 'KALEM' : 'PENCIL', w2 = isTR() ? 'DERS' : 'BOOK';
    const g = K.grid(6, 5, 26, 3, 8, 12, 'font-size:13px;');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { g.at(x, y).textContent = ch; }));
    const list = [w1, w2, isTR() ? 'SİLGİ' : 'ERASER'].map((w, i) => K.box(186, 22 + i * 26, 68, 20, `font-size:11px;justify-content:flex-start;color:${C.dim}`, '• ' + w));
    const hand = K.hand(150, 160);
    const mark = (cells, li, col) => { cells.forEach(c => { c.style.background = col; c.style.color = '#10240f'; }); list[li].style.color = C.green; list[li].innerHTML = '✓ ' + list[li].textContent.slice(2); };
    const path1 = [...w1].map((_, i) => [g.cx(i), g.cy(0)]);
    K.drag(hand, path1, 170, i => { g.at(i, 0).style.background = C.amber; g.at(i, 0).style.color = C.bg; });
    K.q(100, () => mark([...w1].map((_, i) => g.at(i, 0)), 0, C.green));
    if (daily !== 'one') {
      K.wait(500);
      const path2 = [0, 1, 2, 3].map(i => [g.cx(i), g.cy(i + 1)]);
      K.drag(hand, path2, 220, i => { g.at(i, i + 1).style.background = C.amber; g.at(i, i + 1).style.color = C.bg; });
      K.q(100, () => mark([0, 1, 2, 3].map(i => g.at(i, i + 1)), 1, C.sky));
    }
    K.wait(900);
  }


  function sceneChessMate(K, daily) {
    const S = 18, ox = 58, oy = 13;
    const g = K.grid(8, 8, S, 0, ox, oy, 'border-radius:0;font-size:15px;line-height:1;');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.at(c, r).style.background = (r + c) % 2 ? '#8a6a48' : '#e8d3b0';
    const put = (c, r, p, black) => { const e = g.at(c, r); e.textContent = p; e.style.color = black ? '#111' : '#fff'; e.style.textShadow = black ? 'none' : '0 0 2px #000,0 0 1px #000'; };
    put(6, 0, '♚', true); put(5, 1, '♟', true); put(6, 1, '♟', true); put(7, 1, '♟', true);
    put(0, 7, '♜', false); put(6, 7, '♚', false); put(5, 6, '♙', false); put(6, 6, '♙', false); put(7, 6, '♙', false);
    if (daily) K.label(0, 152, W, '⭐ ' + T('Beyaz oynar ve kazanır'), `color:${C.amber}`);
    const hand = K.hand(230, 150);
    K.tap(hand, g.cx(0), g.cy(7), () => {
      g.at(0, 7).style.boxShadow = `inset 0 0 0 3px ${C.amber}`;
      for (let r = 0; r < 7; r++) { const e = g.at(0, r); if (!e.textContent) e.innerHTML = `<span style="${piece('rgba(30,30,30,.45)', 6)}"></span>`; }
    });
    K.wait(400);
    K.tap(hand, g.cx(0), g.cy(0), () => {
      for (let r = 1; r < 7; r++) g.at(0, r).innerHTML = '';
      g.at(0, 7).textContent = ''; g.at(0, 7).style.boxShadow = '';
      put(0, 0, '♜', false); K.pop(g.at(0, 0));
    });
    K.q(500, () => { g.at(6, 0).style.background = C.red; K.box(30, 64, 200, 40, `border-radius:12px;background:rgba(20,16,12,.92);border:2px solid ${C.green};font-size:15px;z-index:20`, daily ? '✅ ' + T('Doğru hamle!') + ' 🔥' : '♚ ' + T('Şah mat!')).classList.add('gh-pop'); });
    K.wait(1500);
  }

  // ------------------------------------------------------------ games
  const GAMES = {
    wordle: [
      ['Gizli kelimeyi tahmin et: harfleri yaz, <b>Enter</b>\'a bas.', K => {
        const word = isTR() ? 'MASAL' : 'MELON';
        const g = K.grid(5, 1, 34, 6, 33, 30, 'font-size:18px;border:2px solid ' + C.line + ';background:transparent;');
        const keys = K.box(70, 108, 120, 34, `border-radius:10px;background:${C.cell};font-size:13px`, 'ENTER ⏎');
        const hand = K.hand(200, 160);
        [...word].forEach((ch, i) => K.q(i ? 330 : 200, () => { const c = g.at(i, 0); c.textContent = ch; c.style.borderColor = C.dim; K.pop(c); }));
        K.wait(300);
        K.tap(hand, 130, 125, () => K.pop(keys));
        K.wait(900);
      }],
      ['Renkler ipucu verir: <b>🟩</b> doğru yerde, <b>🟨</b> kelimede var ama başka yerde, <b>⬛</b> kelimede yok.', K => {
        const word = isTR() ? 'MASAL' : 'MELON';
        const cols = isTR() ? 'ygbby' : 'ygygg';
        const map = { g: '#538d4e', y: '#b59f3b', b: '#3a3a3c' };
        const g = K.grid(5, 1, 34, 6, 33, 26, 'font-size:18px;border:2px solid ' + C.dim + ';background:transparent;');
        [...word].forEach((ch, i) => { g.at(i, 0).textContent = ch; });
        [...cols].forEach((c, i) => K.q(i ? 260 : 300, () => {
          const el = g.at(i, 0); K.cls(el, 'gh-flip');
          setTimeout(() => { el.style.background = map[c]; el.style.borderColor = map[c]; }, 220);
        }));
        K.q(500, () => {
          K.box(20, 92, 220, 22, 'font-size:11px;justify-content:flex-start', `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${map.g};margin-right:6px"></span>` + T('Doğru yer')).classList.add('gh-in');
        });
        K.q(300, () => { K.box(20, 116, 220, 22, 'font-size:11px;justify-content:flex-start', `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${map.y};margin-right:6px"></span>` + T('Var ama başka yerde')).classList.add('gh-in'); });
        K.q(300, () => { K.box(20, 140, 220, 22, 'font-size:11px;justify-content:flex-start', `<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${map.b};margin-right:6px"></span>` + T('Kelimede yok')).classList.add('gh-in'); });
        K.wait(1800);
      }],
      ['<b>6 hakkın</b> var. Günde 2 kelime oynanır; her kelime için 25 dakika çalışman gerekir.', K => {
        const a = isTR() ? 'MASAL' : 'MELON', b = isTR() ? 'KALEM' : 'LEMON';
        const g = K.grid(5, 2, 30, 5, 43, 18, 'font-size:16px;color:#fff;');
        const ca = isTR() ? 'ygbby' : 'ygygg', map = { g: '#538d4e', y: '#b59f3b', b: '#3a3a3c' };
        [...a].forEach((ch, i) => { const e = g.at(i, 0); e.textContent = ch; e.style.background = map[ca[i]]; });
        [...b].forEach((ch, i) => K.q(i ? 160 : 400, () => { const e = g.at(i, 1); e.textContent = ch; K.pop(e); }));
        [...b].forEach((_, i) => K.q(i ? 200 : 400, () => { const e = g.at(i, 1); K.cls(e, 'gh-flip'); setTimeout(() => { e.style.background = map.g; }, 220); }));
        K.q(500, () => K.box(40, 100, 180, 40, `border-radius:12px;background:${C.panel};border:2px solid ${C.green};font-size:15px`, '🎉 ' + T('Buldun!')).classList.add('gh-pop'));
        K.wait(1500);
      }]
    ],
    snake: [
      ['Ekranı bir yöne <b>kaydır</b> (ya da ok tuşlarını kullan): yılan o yöne döner.', K => sceneSnake(K, { snake: [[5, 6], [4, 6], [3, 6]], dir: 'r', ticks: 16, turns: { 4: 'u', 8: 'r', 11: 'd' } })],
      ['<b>🍎</b> yedikçe uzarsın. Duvara ya da kendine çarparsan oyun biter. Alttan <b>harita</b> seçebilirsin.', K => sceneSnake(K, { snake: [[3, 5], [2, 5], [1, 5]], dir: 'r', food: [8, 5], ticks: 21, turns: { 7: 'd' } })]
    ],
    mines: [
      ['Bir kareye <b>dokun</b>, açılsın. Sayı, çevresindeki 8 karede kaç mayın olduğunu gösterir.', K => minesScene(K, 0)],
      ['Mayın olduğunu düşündüğün kareye <b>basılı tut</b> (ya da Bayrak Modu\'nu aç) ve <b>🚩</b> koy.', K => minesScene(K, 1)],
      ['Mayınsız bütün kareleri açınca kazanırsın. Mayına basarsan <b>💥</b> oyun biter.', K => minesScene(K, 2)]
    ],
    memory: [
      ['İki karta <b>dokun</b>. Aynı hayvan çıkarsa kartlar açık kalır.', K => memoryScene(K, true)],
      ['Farklıysa kartlar kapanır; yerlerini <b>aklında tut</b>. Hepsini en az hamlede eşleştir.', K => memoryScene(K, false)]
    ],
    xox: [
      ['Boş bir kareye <b>dokun</b> ve X koy. Yapay zeka O ile karşılık verir.', K => xoxScene(K, false)],
      ['Üç X\'i <b>yatay, dikey ya da çapraz</b> dizen turu alır. <b>3 turu</b> ilk alan maçı kazanır!', K => xoxScene(K, true)]
    ],
    four: [
      ['Bir sütuna <b>dokun</b>: taşın en alttaki boş yere düşer.', K => fourScene(K, false)],
      ['Aynı renkten <b>4 taşı</b> yatay, dikey ya da çapraz hizala!', K => fourScene(K, true)]
    ],
    merge: [
      ['Ekranı bir yöne kaydır: bütün kutular o yöne kayar.', K => mergeScene(K, 1)],
      ['Aynı iki sayı çarpışınca birleşip iki katına çıkar. Hedef 2048; yer kalmazsa oyun biter.', K => mergeScene(K, 2)]
    ],
    slide: [
      ['Boşluğun yanındaki karoya <b>dokun</b>: karo boşluğa kayar.', K => slideScene(K, 1)],
      ['Karoları <b>1\'den 15\'e</b> sıraya diz. (Burada küçük bir örnek var.)', K => slideScene(K, 2)]
    ],
    simon: [
      ['<b>▶ Başla</b>\'ya bas ve izle: renkler sırayla yanar.', K => simonScene(K, false)],
      ['Aynı sırayla renklere <b>dokun</b>. Her turda sıra bir renk uzar.', K => simonScene(K, true)]
    ],
    sudoku: [
      ['Boş bir kareye <b>dokun</b>, sonra alttan bir rakam seç.', K => sudokuScene(K, 1)],
      ['Her <b>satırda, sütunda ve 3x3 kutuda</b> 1–9 rakamları birer kez bulunmalı.', K => sudokuScene(K, 2)]
    ],
    hangman: [
      ['Kategori ipucuna bak ve klavyeden bir harf <b>seç</b>. Doğru harf yerine yerleşir.', K => hangmanScene(K, 1)],
      ['Yanlış harf adamı bir parça çizer. Adam tamamlanmadan kelimeyi <b>bul</b>!', K => hangmanScene(K, 2)]
    ],
    wordsearch: [
      ['Parmağını kelimenin ilk harfinden son harfine <b>sürükle</b>.', K => sceneWordSearch(K, 'one')],
      ['Kelimeler yatay, dikey ya da <b>çapraz</b> olabilir. Listedeki bütün kelimeleri bul.', K => sceneWordSearch(K)]
    ],
    bricks: [
      ['Parmağını sağa sola <b>sürükle</b>: raket parmağını takip eder.', K => bricksScene(K, false)],
      ['Topu raketle sektir, <b>bütün tuğlaları</b> kır. Topu aşağı düşürme!', K => bricksScene(K, true)]
    ],
    lights: [
      ['Bir lambaya <b>dokun</b>: kendisi ve 4 komşusu birlikte değişir.', K => lightsScene(K, false)],
      ['Bütün lambaları <b>söndür</b>!', K => lightsScene(K, true)]
    ],
    anagram: [
      ['Karışık harflere doğru sırayla <b>dokun</b> ve kelimeyi kur.', K => anagramScene(K, false)],
      ['Takılırsan <b>💡 İpucu</b>, yanlış harfe bastıysan <b>⌫ Geri</b>.', K => anagramScene(K, true)]
    ],
    reaction: [
      ['Başlamak için <b>dokun</b>. Ekran kırmızıyken bekle: erken dokunursan sayılmaz.', K => reactionScene(K, false)],
      ['Ekran <b>yeşile</b> döner dönmez dokun! 5 denemenin ortalaması alınır.', K => reactionScene(K, true)]
    ],
    chess_puzzle: [
      ['Taşına <b>dokun</b>: gidebileceği kareler noktayla görünür. Sonra hedef kareye dokun.', K => chessMoveScene(K)],
      ['Konumda tek bir <b>en iyi hamle</b> var. Onu bul, takılırsan <b>💡 İpucu</b> al.', K => sceneChessMate(K, true)]
    ],
    daily_puzzle: [
      ['Günün bulmacası: <b>en iyi hamleyi</b> bul. Taşına dokun, sonra hedef kareye dokun.', K => sceneChessMate(K, true)],
      ['Her gün yeni bir bulmaca gelir. Her gün çözerek <b>🔥 serini</b> büyüt.', K => streakScene(K)]
    ],
    checkers: [
      ['Taşına <b>dokun</b>, sonra gideceği kareye dokun. Taşlar <b>ileri ve yana</b> birer kare gider.', K => checkersScene(K, 1)],
      ['Rakip taşın üstünden <b>atlayarak</b> alırsın. Alabiliyorsan almak <b>zorunlu</b>!', K => checkersScene(K, 2)],
      ['Son sıraya ulaşan taş <b>👑 dama</b> olur; dama boş karelerde uçarak ilerler.', K => checkersScene(K, 3)]
    ],
    wheel: [
      ['Parmağını harflerin üstünde <b>kaydır</b>, kelimeyi kur ve bırak. Harflere tek tek dokunabilirsin de.', K => wheelScene(K)],
      ['Doğru kelime <b>bulmacaya</b> yerleşir. Tabloda olmayan kelimeler <b>⭐ bonus</b> sayılır.', K => wheelScene(K, true)],
      ['Her gün yeni bulmaca. Günlük oyunlar biletsiz; bugün bir çalışma seansı bitirince açılır.', K => dailyLockScene(K)]
    ]
  };

  // ------------------------------------------------------------ scene bodies
  function wheelScene(K, bonus) {
    const w = [...T('KALEM')].slice(0, 5);
    const slots = w.map((ch, i) => K.box(130 - w.length * 15 + i * 30, 8, 27, 27, 'border-radius:6px;font-size:14px;background:' + C.cell, ''));
    K.box(78, 46, 104, 104, 'border-radius:50%;background:' + C.panel);
    const pos = w.map((ch, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / w.length; return [130 + Math.cos(a) * 36, 98 + Math.sin(a) * 36]; });
    const L = w.map((ch, i) => K.box(pos[i][0] - 13, pos[i][1] - 13, 26, 26, 'border-radius:50%;font-size:14px', ch));
    const hand = K.hand(235, 165);
    K.wait(200);
    w.forEach((ch, i) => K.tap(hand, pos[i][0], pos[i][1], () => { L[i].style.background = '#a85f30'; }));
    K.q(300, () => { w.forEach((ch, i) => { slots[i].textContent = ch; slots[i].style.background = '#657a56'; K.pop(slots[i]); }); if (bonus) K.floatText(210, 40, '⭐ +1'); });
    K.wait(1200);
  }

  function minesScene(K, mode) {
    const COLS = 6, ROWS = 4, S = 28, G = 3, ox = 37, oy = 14;
    const mines = [[4, 0], [5, 2], [1, 3]];
    const isMine = (c, r) => mines.some(m => m[0] === c && m[1] === r);
    const num = (c, r) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isMine(c + dx, r + dy)) n++; return n; };
    const g = K.grid(COLS, ROWS, S, G, ox, oy, `font-size:14px;background:#5c4c36;border-bottom:3px solid #2a2420;`);
    const colors = ['', '#60a5fa', '#4ade80', '#f87171'];
    const open = (c, r) => { const e = g.at(c, r); e.style.background = '#211b16'; e.style.borderBottom = '0'; const n = num(c, r); e.textContent = n || ''; e.style.color = colors[n] || C.text; };
    const flood = (c0, r0) => {
      const seen = {}, stack = [[c0, r0]], order = [];
      while (stack.length) {
        const [c, r] = stack.shift(); const k = c + ',' + r;
        if (seen[k] || c < 0 || r < 0 || c >= COLS || r >= ROWS || isMine(c, r)) continue;
        seen[k] = 1; order.push([c, r]);
        if (!num(c, r)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) stack.push([c + dx, r + dy]);
      }
      return order;
    };
    const hand = K.hand(230, 160);
    if (mode === 0) {
      K.tap(hand, g.cx(0), g.cy(0), () => flood(0, 0).forEach(([c, r], i) => setTimeout(() => open(c, r), i * 35)));
      K.wait(1200);
      return;
    }
    flood(0, 0).forEach(([c, r]) => open(c, r));
    if (mode === 1) {
      K.q(0, () => hand.to(g.cx(4), g.cy(0), 520));
      K.q(580, () => { hand.press(); K.ripple(g.cx(4), g.cy(0)); });
      K.q(450, () => K.ripple(g.cx(4), g.cy(0)));
      K.q(250, () => { hand.release(); const e = g.at(4, 0); e.textContent = '🚩'; K.pop(e); });
      K.wait(1300);
      return;
    }
    g.at(4, 0).textContent = '🚩';
    const rest = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!isMine(c, r) && g.at(c, r).style.borderBottom !== '0px') rest.push([c, r]);
    rest.forEach(([c, r], i) => K.q(i ? 90 : 300, () => { open(c, r); K.pop(g.at(c, r)); }));
    K.q(400, () => K.box(50, 60, 160, 44, `border-radius:12px;background:rgba(20,16,12,.92);border:2px solid ${C.green};font-size:15px;z-index:20`, '✅ ' + T('Kazandın!')).classList.add('gh-pop'));
    K.wait(1400);
  }

  function memoryScene(K, match) {
    const emo = ['🐱', '🐶', '🐱', '🐰', '🐶', '🐹', '🐰', '🐹'];
    const g = K.grid(4, 2, 46, 8, 34, 28, `font-size:24px;background:#a85f30;border-bottom:3px solid #6b3a1c;`);
    for (let i = 0; i < 8; i++) g.at(i % 4, Math.floor(i / 4)).textContent = '❔';
    const flip = (i, show) => { const e = g.at(i % 4, Math.floor(i / 4)); K.cls(e, 'gh-flip'); setTimeout(() => { e.textContent = show ? emo[i] : '❔'; e.style.background = show ? C.cell : '#a85f30'; }, 220); };
    const hand = K.hand(130, 160);
    const a = match ? 0 : 1, b = match ? 2 : 3;
    const pos = i => [g.cx(i % 4), g.cy(Math.floor(i / 4))];
    K.tap(hand, ...pos(a), () => flip(a, true));
    K.wait(250);
    K.tap(hand, ...pos(b), () => flip(b, true));
    K.wait(500);
    if (match) {
      K.q(0, () => [a, b].forEach(i => { const e = g.at(i % 4, Math.floor(i / 4)); e.style.boxShadow = `0 0 0 3px ${C.green}`; K.pop(e); }));
      K.q(200, () => K.floatText(W / 2, 140, '✓ ' + T('Eşleşti!'), C.green));
    } else {
      K.q(0, () => [a, b].forEach(i => K.cls(g.at(i % 4, Math.floor(i / 4)), 'gh-shake')));
      K.q(700, () => { flip(a, false); flip(b, false); });
    }
    K.wait(1300);
  }

  function xoxScene(K, win) {
    const g = K.grid(3, 3, 44, 5, 63, 12, 'font-size:28px;');
    const put = (c, r, s) => { const e = g.at(c, r); e.textContent = s; e.style.color = s === 'X' ? '#fb7185' : C.sky; K.pop(e); };
    const hand = K.hand(230, 160);
    if (!win) {
      K.tap(hand, g.cx(1), g.cy(1), () => put(1, 1, 'X'));
      K.q(600, () => { put(0, 0, 'O'); K.floatText(g.cx(0) + 30, g.cy(0), '🤖', C.sky); });
      K.wait(1200);
      return;
    }
    put(1, 1, 'X'); put(0, 0, 'O'); put(2, 0, 'X'); put(1, 0, 'O');
    K.wait(500);
    K.tap(hand, g.cx(0), g.cy(2), () => put(0, 2, 'X'));
    K.q(400, () => [[0, 2], [1, 1], [2, 0]].forEach(([c, r]) => { const e = g.at(c, r); e.style.background = C.greenD; K.pop(e); }));
    K.q(400, () => K.floatText(W / 2, 150, '🏆', C.amber));
    K.wait(1300);
  }

  function fourScene(K, win) {
    const COLS = 7, ROWS = 5, S = 22, G = 3, ox = 44, oy = 32;
    K.box(ox - 5, oy - 5, COLS * (S + G) + 7, ROWS * (S + G) + 7, 'border-radius:10px;background:#1e3a8a');
    const g = K.grid(COLS, ROWS, S, G, ox, oy, 'border-radius:50%;background:#0f172a;');
    const height = Array(COLS).fill(0);
    const drop = (c, color, instant) => {
      const r = ROWS - 1 - height[c]++;
      const d = K.box(g.cx(c) - S / 2, instant ? g.cy(r) - S / 2 : oy - 30, S, S, piece(color, S, 'z-index:5;transition:top .38s cubic-bezier(.5,0,1,1)'));
      if (!instant) requestAnimationFrame(() => requestAnimationFrame(() => { d.style.top = (g.cy(r) - S / 2) + 'px'; }));
      return { d, r };
    };
    const hand = K.hand(230, 165);
    const Y = '#facc15', R = '#ef4444';
    if (!win) {
      K.tap(hand, g.cx(3), oy - 14, () => drop(3, Y));
      K.q(700, () => drop(4, R));
      K.wait(400);
      K.tap(hand, g.cx(3), oy - 14, () => drop(3, Y));
      K.wait(900);
      return;
    }
    drop(1, Y, true); drop(2, Y, true); drop(3, Y, true);
    drop(1, R, true); drop(2, R, true); drop(5, R, true);
    const pieces = [];
    K.wait(400);
    K.tap(hand, g.cx(4), oy - 14, () => pieces.push(drop(4, Y)));
    K.q(600, () => [1, 2, 3, 4].forEach(c => { const e = g.at(c, ROWS - 1); e.style.boxShadow = `0 0 0 3px ${C.green}`; }));
    K.q(200, () => K.floatText(W / 2, 20, '🏆 4!', C.amber));
    K.wait(1300);
  }

  function mergeScene(K, mode) {
    const S = 34, G = 5, ox = 52, oy = 7;
    const col = { 2: '#4a4038', 4: '#6b5747', 8: '#a85f30', 16: '#c2703a', 2048: C.amber };
    K.box(ox - 5, oy - 5, 4 * (S + G) + 5, 4 * (S + G) + 5, 'border-radius:12px;background:#15110d');
    K.grid(4, 4, S, G, ox, oy);
    const X = c => ox + c * (S + G), Y = r => oy + r * (S + G);
    const tile = (c, r, v) => K.box(X(c), Y(r), S, S, `border-radius:8px;background:${col[v]};color:${v === 2048 ? '#1c1712' : '#fff'};font-size:${v > 99 ? 12 : 16}px;z-index:5`, v);
    const go = (el, c, r) => { el.style.left = X(c) + 'px'; el.style.top = Y(r) + 'px'; };
    const swipe = (from, to, fn) => K.drag(hand, [from, to], 420, i => { if (i === 1) fn(); });
    let hand;
    if (mode === 1) {
      const a = tile(0, 0, 2), b = tile(1, 2, 4), c = tile(0, 3, 8);
      hand = K.hand(80, 90);
      K.wait(400);
      swipe([80, 90], [190, 90], () => { go(a, 3, 0); go(b, 3, 2); go(c, 3, 3); });
      K.wait(900);
      swipe([190, 110], [190, 40], () => { go(b, 3, 1); go(c, 3, 2); });
      K.wait(1400);
      return;
    }
    let a = tile(0, 1, 8), b = tile(3, 1, 8), c = tile(3, 2, 16);
    hand = K.hand(80, 120);
    K.wait(400);
    swipe([80, 120], [190, 120], () => { go(a, 3, 1); setTimeout(() => { a.remove(); b.textContent = 16; b.style.background = col[16]; K.pop(b); }, 260); });
    K.q(700, () => K.floatText(X(3) + S / 2, Y(1), '8 + 8 = 16', C.green));
    K.wait(700);
    K.q(400, () => { const t = tile(1, 1, 2048); t.style.width = t.style.height = (2 * S + G) + 'px'; t.style.fontSize = '22px'; K.pop(t); });
    K.wait(1600);
  }

  function slideScene(K, mode) {
    const S = 44, G = 5, ox = 60, oy = 12;
    K.box(ox - 4, oy - 4, 3 * (S + G) + 3, 3 * (S + G) + 3, `border-radius:12px;background:#15110d`);
    let board = mode === 1 ? [1, 2, 3, 4, 0, 6, 7, 5, 8] : [1, 2, 3, 4, 5, 6, 7, 0, 8];
    const els = {};
    const place = (n, i) => { els[n].style.left = (ox + (i % 3) * (S + G)) + 'px'; els[n].style.top = (oy + Math.floor(i / 3) * (S + G)) + 'px'; };
    board.forEach((n, i) => { if (!n) return; els[n] = K.box(0, 0, S, S, `border-radius:10px;background:${C.cell};border-bottom:3px solid #1c1712;font-size:20px`, n); place(n, i); });
    const hand = K.hand(230, 160);
    const move = n => { const i = board.indexOf(n), z = board.indexOf(0); board[z] = n; board[i] = 0; place(n, z); };
    const center = n => { const i = board.indexOf(n); return [ox + (i % 3) * (S + G) + S / 2, oy + Math.floor(i / 3) * (S + G) + S / 2]; };
    const seq = mode === 1 ? [5, 8] : [8];
    seq.forEach(n => { K.tap(hand, ...center(n), () => move(n)); K.wait(300); });
    K.q(300, () => Object.values(els).forEach(e => { e.style.background = C.greenD; }));
    K.q(100, () => K.floatText(W / 2, 150, '✓ 1–8', C.green));
    K.wait(1200);
  }

  function simonScene(K, play) {
    const cols = ['#e11d48', '#0284c7', '#d97706', '#16a34a'];
    const S = 56, G = 8, ox = 70, oy = 14;
    const pads = cols.map((c, i) => K.box(ox + (i % 2) * (S + G), oy + Math.floor(i / 2) * (S + G), S, S, `border-radius:16px;background:${c};opacity:.35`));
    const lab = K.label(0, 146, W, play ? '👆 ' + T('Sıra sende') : '👀 ' + T('İzle'), `color:${C.amber}`);
    const lit = i => { pads[i].style.opacity = '1'; pads[i].style.transform = 'scale(1.06)'; setTimeout(() => { pads[i].style.opacity = '.35'; pads[i].style.transform = ''; }, 380); };
    const seq = [0, 3, 1];
    if (!play) {
      seq.forEach((p, i) => K.q(i ? 650 : 500, () => lit(p)));
      K.wait(1200);
      return;
    }
    const hand = K.hand(230, 160);
    seq.forEach(p => { K.tap(hand, ox + (p % 2) * (S + G) + S / 2, oy + Math.floor(p / 2) * (S + G) + S / 2, () => lit(p)); K.wait(150); });
    K.q(300, () => { lab.textContent = '✅ ' + T('Seviye') + ' 4'; K.pop(lab); });
    K.wait(1000);
  }

  function sudokuScene(K, mode) {
    if (mode === 1) {
      const vals = [5, 3, 0, 6, 0, 2, 0, 9, 8];
      const g = K.grid(3, 3, 32, 3, 81, 6, `font-size:16px;`);
      K.box(78, 3, 108, 108, `border:2px solid ${C.amber};border-radius:8px;background:transparent;pointer-events:none`);
      vals.forEach((v, i) => { g.at(i % 3, Math.floor(i / 3)).textContent = v || ''; });
      const pad = K.grid(9, 1, 24, 3, 9, 128, 'font-size:13px;background:#5c4c36;');
      for (let i = 0; i < 9; i++) pad.at(i, 0).textContent = i + 1;
      const hand = K.hand(230, 160);
      K.tap(hand, g.cx(2), g.cy(0), () => { g.at(2, 0).style.background = '#6b5a3e'; g.at(2, 0).style.boxShadow = `inset 0 0 0 2px ${C.amber}`; });
      K.wait(250);
      K.tap(hand, pad.cx(3), pad.cy(0), () => { const e = g.at(2, 0); e.textContent = '4'; e.style.color = C.sky; K.pop(e); });
      K.wait(1000);
      return;
    }
    const row = [7, 2, 9, 0, 5, 1, 8, 3, 6];
    const g = K.grid(9, 1, 24, 3, 9, 30, 'font-size:14px;');
    row.forEach((v, i) => { g.at(i, 0).textContent = v || ''; });
    const hand = K.hand(230, 160);
    K.label(0, 6, W, '1 2 3 4 5 6 7 8 9', `color:${C.dim};letter-spacing:2px`);
    K.tap(hand, g.cx(3), g.cy(0), () => { const e = g.at(3, 0); e.textContent = '4'; e.style.color = C.sky; K.pop(e); });
    K.q(400, () => row.forEach((_, i) => setTimeout(() => { g.at(i, 0).style.background = C.greenD; }, i * 60)));
    K.q(700, () => K.box(30, 82, 200, 50, `border-radius:12px;background:${C.panel};border:1px solid ${C.line};font-size:11px;line-height:1.5;text-align:center;padding:4px`, '↔ ' + T('Satır') + ' • ↕ ' + T('Sütun') + ' • ▦ ' + T('3x3 kutu') + '<br>' + T('Her rakam bir kez')).classList.add('gh-in'));
    K.wait(1600);
  }

  function hangmanScene(K, mode) {
    const word = isTR() ? 'KEDİ' : 'TIGER';
    const keys = isTR() ? ['K', 'A', 'D', 'E', 'İ', 'M'] : ['T', 'A', 'G', 'E', 'R', 'O'];
    const wrong = isTR() ? 'M' : 'O';
    K.label(8, 6, 140, '🏷️ ' + T('Hayvan'), `justify-content:flex-start;color:${C.amber}`);
    const slots = [...word].map((_, i) => K.box(14 + i * 26, 50, 22, 26, `border-bottom:3px solid ${C.dim};font-size:16px`));
    const svg = K.box(160, 6, 92, 100, '', `<svg width="92" height="100" viewBox="0 0 92 100" stroke="#d3be9e" stroke-width="4" fill="none" stroke-linecap="round">
      <line x1="8" y1="96" x2="60" y2="96"/><line x1="22" y1="96" x2="22" y2="8"/><line x1="22" y1="8" x2="64" y2="8"/><line x1="64" y1="8" x2="64" y2="20"/>
      <circle id="ghHead" cx="64" cy="30" r="10" style="opacity:${mode === 2 ? 0 : 0};transition:opacity .3s"/></svg>`);
    const kb = keys.map((k, i) => { const b = K.box(10 + i * 41, 122, 36, 36, `border-radius:9px;background:#5c4c36;font-size:15px`, k); return b; });
    const hand = K.hand(130, 165);
    const press = k => {
      const i = keys.indexOf(k), b = kb[i];
      K.tap(hand, 10 + i * 41 + 18, 140, () => {
        if (word.includes(k)) { b.style.background = '#657a56'; [...word].forEach((ch, j) => { if (ch === k) { slots[j].textContent = k; K.pop(slots[j]); } }); }
        else { b.style.background = '#1c1712'; b.style.color = '#5c4c36'; const h = svg.querySelector('#ghHead'); if (h) h.style.opacity = '1'; K.cls(svg, 'gh-shake'); }
      });
      K.wait(300);
    };
    if (mode === 1) { press(word[0]); press(word[2]); }
    else { slots[0].textContent = word[0]; kb[0].style.background = '#657a56'; press(wrong); }
    K.wait(1000);
  }

  function bricksScene(K, play) {
    const cols = ['#f43f5e', '#f59e0b', '#22c55e'];
    const bricks = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) bricks.push(K.box(9 + c * 35, 10 + r * 14, 32, 11, `border-radius:3px;background:${cols[r]}`));
    const paddle = K.box(100, 150, 60, 9, `border-radius:6px;background:${C.amber};transition:left .45s cubic-bezier(.4,0,.2,1)`);
    const hand = K.hand(130, 166);
    const follow = x => { hand.to(x, 166, 450); paddle.style.left = (x - 30) + 'px'; };
    if (!play) {
      K.q(300, () => hand.press());
      [60, 200, 90, 160].forEach(x => K.q(560, () => follow(x)));
      K.q(560, () => hand.release());
      K.wait(500);
      return;
    }
    const ball = K.box(124, 138, 11, 11, piece('#fff', 11, 'transition:left .7s linear,top .7s linear'));
    K.q(400, () => { ball.style.left = '170px'; ball.style.top = '40px'; });
    K.q(700, () => { const b = bricks[2 * 7 + 4]; b.style.transform = 'scale(1.4)'; b.style.opacity = '0'; K.floatText(186, 40, '+10'); ball.style.left = '215px'; ball.style.top = '110px'; });
    K.q(250, () => follow(195));
    K.q(450, () => { ball.style.left = '196px'; ball.style.top = '138px'; });
    K.q(700, () => { ball.style.left = '120px'; ball.style.top = '40px'; });
    K.q(700, () => { const b = bricks[2 * 7 + 3]; b.style.transform = 'scale(1.4)'; b.style.opacity = '0'; K.floatText(130, 40, '+10'); });
    K.wait(900);
  }

  function lightsScene(K, solve) {
    const N = 5, S = 24, G = 4, ox = 62, oy = 12;
    const g = K.grid(N, N, S, G, ox, oy, 'border-radius:50%;');
    const on = {};
    const set = (c, r, v) => { if (c < 0 || r < 0 || c >= N || r >= N) return; on[c + ',' + r] = v; const e = g.at(c, r); e.style.background = v ? '#fde047' : '#3d332a'; e.style.boxShadow = v ? '0 0 10px #fde047' : 'none'; };
    const toggle = (c, r) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => set(c + dx, r + dy, !on[(c + dx) + ',' + (r + dy)]));
    const hand = K.hand(230, 165);
    if (!solve) {
      K.tap(hand, g.cx(2), g.cy(2), () => toggle(2, 2));
      K.wait(700);
      K.tap(hand, g.cx(2), g.cy(2), () => toggle(2, 2));
      K.wait(700);
      return;
    }
    toggle(1, 1); toggle(3, 3);
    K.wait(500);
    K.tap(hand, g.cx(1), g.cy(1), () => toggle(1, 1));
    K.wait(300);
    K.tap(hand, g.cx(3), g.cy(3), () => toggle(3, 3));
    K.q(300, () => K.floatText(W / 2, 156, '✨ ' + T('Hepsi söndü!'), C.green));
    K.wait(1100);
  }

  function anagramScene(K, help) {
    const word = isTR() ? 'KALEM' : 'LEMON';
    const tiles = isTR() ? ['L', 'E', 'K', 'M', 'A'] : ['N', 'L', 'O', 'M', 'E'];
    const S = 34, G = 6, sx = (W - (5 * S + 4 * G)) / 2;
    const slots = [...word].map((_, i) => K.box(sx + i * (S + G), 14, S, S, `border-radius:8px;border:2px solid ${C.line};font-size:17px`));
    const tb = tiles.map((ch, i) => K.box(sx + i * (S + G), 70, S, S + 4, `border-radius:10px;background:#a85f30;border-bottom:4px solid #6b3a1c;font-size:17px`, ch));
    const hand = K.hand(230, 165);
    let n = 0;
    const pick = ch => {
      const i = tiles.findIndex((t, k) => t === ch && tb[k].dataset.u !== '1');
      K.tap(hand, sx + i * (S + G) + S / 2, 90, () => { tb[i].dataset.u = '1'; tb[i].style.background = C.panel; tb[i].style.color = C.line; const s = slots[n++]; s.textContent = ch; s.style.borderColor = C.amber; s.style.color = C.amber; K.pop(s); }, 420);
    };
    if (!help) {
      [...word].forEach(pick);
      K.q(300, () => slots.forEach(s => { s.style.background = C.greenD; s.style.color = '#fff'; }));
      K.wait(900);
      return;
    }
    const btns = ['⌫ ' + T('Geri'), '🔀', '💡 ' + T('İpucu')].map((t, i) => K.box(20 + i * 76, 126, 68, 32, `border-radius:10px;font-size:12px;background:${i === 2 ? '#d97706' : C.cell}`, t));
    K.tap(hand, 20 + 2 * 76 + 34, 142, () => { K.pop(btns[2]); const s = slots[n++]; s.textContent = word[0]; s.style.borderColor = C.amber; s.style.background = 'rgba(217,119,6,.3)'; K.pop(s); const i = tiles.indexOf(word[0]); tb[i].dataset.u = '1'; tb[i].style.background = C.panel; tb[i].style.color = C.line; });
    K.wait(400);
    pick(word[2]);
    K.wait(300);
    K.tap(hand, 20 + 34, 142, () => { K.pop(btns[0]); n--; slots[n].textContent = ''; slots[n].style.borderColor = C.line; const i = tiles.indexOf(word[2]); tb[i].dataset.u = ''; tb[i].style.background = '#a85f30'; tb[i].style.color = C.text; });
    K.wait(1000);
  }

  function reactionScene(K, good) {
    const pad = K.box(20, 10, 220, 150, `border-radius:22px;border:4px solid #5c4c36;background:#3d332a;font-size:16px;flex-direction:column;gap:4px;transition:background .15s`, '👆 ' + T('Dokun'));
    const set = (bg, bd, txt) => { pad.style.background = bg; pad.style.borderColor = bd; pad.innerHTML = txt; };
    const hand = K.hand(225, 150);
    K.tap(hand, 130, 120, () => set('#9f1239', '#f43f5e', '⏳ ' + T('Bekle...')));
    if (!good) {
      K.wait(900);
      K.tap(hand, 130, 120, () => { set('#b45309', '#fbbf24', '🙈 ' + T('Erken!')); K.cls(pad, 'gh-shake'); });
      K.wait(1100);
      return;
    }
    K.q(1400, () => set('#15803d', '#4ade80', '⚡ ' + T('ŞİMDİ!')));
    K.q(250, () => { hand.tapNow(); set('#3d332a', '#5c4c36', '<span style="font-size:28px;color:#fcd34d">231 ms</span>'); K.pop(pad); });
    K.wait(1300);
  }

  function chessMoveScene(K) {
    const S = 18, ox = 58, oy = 13;
    const g = K.grid(8, 8, S, 0, ox, oy, 'border-radius:0;font-size:15px;line-height:1;');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.at(c, r).style.background = (r + c) % 2 ? '#8a6a48' : '#e8d3b0';
    const back = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'];
    const put = (c, r, p, black) => { const e = g.at(c, r); e.textContent = p; e.style.color = black ? '#111' : '#fff'; e.style.textShadow = black ? 'none' : '0 0 2px #000,0 0 1px #000'; };
    for (let c = 0; c < 8; c++) { put(c, 0, back[c], true); put(c, 1, '♟', true); put(c, 6, '♙', false); put(c, 7, back[c], false); }
    const hand = K.hand(230, 160);
    K.tap(hand, g.cx(6), g.cy(7), () => {
      g.at(6, 7).style.boxShadow = `inset 0 0 0 3px ${C.amber}`;
      [[5, 5], [7, 5]].forEach(([c, r]) => { g.at(c, r).innerHTML = `<span style="${piece('rgba(30,30,30,.45)', 7)}"></span>`; });
    });
    K.wait(500);
    K.tap(hand, g.cx(5), g.cy(5), () => {
      g.at(7, 5).innerHTML = ''; g.at(6, 7).textContent = ''; g.at(6, 7).style.boxShadow = '';
      g.at(5, 5).innerHTML = ''; put(5, 5, '♞', false); K.pop(g.at(5, 5));
    });
    K.q(700, () => { g.at(4, 1).textContent = ''; put(4, 3, '♟', true); K.pop(g.at(4, 3)); K.floatText(g.cx(4) + 40, g.cy(2), '🤖', C.sky); });
    K.wait(1100);
  }

  function streakScene(K) {
    const days = [T('Pzt'), T('Sal'), T('Çar'), T('Per'), T('Cum')];
    const bs = days.map((d, i) => K.box(18 + i * 46, 40, 40, 52, `border-radius:12px;background:${C.cell};font-size:10px;flex-direction:column;gap:2px`, `<span>${d}</span><span style="font-size:18px">${i < 3 ? '✅' : '·'}</span>`));
    const fire = K.box(80, 110, 100, 36, `border-radius:12px;background:${C.panel};border:1px solid ${C.line};font-size:18px`, '🔥 3');
    K.q(700, () => { bs[3].innerHTML = `<span>${days[3]}</span><span style="font-size:18px">✅</span>`; K.pop(bs[3]); });
    K.q(300, () => { fire.textContent = '🔥 4'; K.pop(fire); fire.style.borderColor = C.amber; });
    K.wait(1500);
  }

  function checkersScene(K, mode) {
    const S = 18, ox = 58, oy = 13;
    const g = K.grid(8, 8, S, 0, ox, oy, 'border-radius:0;');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.at(c, r).style.background = (r + c) % 2 ? '#c9a77c' : '#e2c9a0';
    const pcs = {};
    const add = (c, r, white, king) => { const p = K.box(g.cx(c) - 7, g.cy(r) - 7, 14, 14, piece(white ? '#f5ecd9' : '#2b211a', 14, `border:2px solid ${white ? '#a08868' : '#000'};font-size:9px;z-index:5;transition:left .35s,top .35s,opacity .3s`), king ? '👑' : ''); pcs[c + ',' + r] = p; return p; };
    const mv = (p, c, r) => { p.style.left = (g.cx(c) - 7) + 'px'; p.style.top = (g.cy(r) - 7) + 'px'; };
    const dot = (c, r) => { g.at(c, r).innerHTML = `<span style="${piece('rgba(63,122,58,.75)', 7)}"></span>`; };
    const clearDots = () => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.at(c, r).innerHTML = ''; };
    const hand = K.hand(230, 160);
    if (mode === 1) {
      const p = add(3, 5, true); add(1, 2, false); add(6, 2, false); add(5, 6, true);
      K.tap(hand, g.cx(3), g.cy(5), () => { p.style.boxShadow = `0 0 0 3px ${C.amber}`; dot(3, 4); dot(2, 5); dot(4, 5); });
      K.wait(400);
      K.tap(hand, g.cx(3), g.cy(4), () => { clearDots(); p.style.boxShadow = ''; mv(p, 3, 4); });
      K.wait(1000);
      return;
    }
    if (mode === 2) {
      const p = add(3, 5, true), v = add(3, 4, false); add(6, 1, false); add(1, 6, true);
      K.q(200, () => { p.style.boxShadow = `0 0 0 3px ${C.red}`; K.floatText(g.cx(3), g.cy(5) + 24, '❗', C.red); });
      K.wait(400);
      K.tap(hand, g.cx(3), g.cy(5), () => { p.style.boxShadow = `0 0 0 3px ${C.amber}`; dot(3, 3); });
      K.wait(300);
      K.tap(hand, g.cx(3), g.cy(3), () => { clearDots(); p.style.boxShadow = ''; mv(p, 3, 3); setTimeout(() => { v.style.opacity = '0'; K.floatText(g.cx(3), g.cy(4), '+1'); }, 300); });
      K.wait(1100);
      return;
    }
    const p = add(4, 1, true); add(1, 3, false);
    K.tap(hand, g.cx(4), g.cy(1), () => { p.style.boxShadow = `0 0 0 3px ${C.amber}`; dot(4, 0); });
    K.wait(300);
    K.tap(hand, g.cx(4), g.cy(0), () => { clearDots(); p.style.boxShadow = ''; mv(p, 4, 0); setTimeout(() => { p.textContent = '👑'; K.pop(p); }, 380); });
    K.wait(700);
    K.tap(hand, g.cx(4), g.cy(0), () => { p.style.boxShadow = `0 0 0 3px ${C.amber}`; for (let r = 1; r < 8; r++) dot(4, r); });
    K.wait(300);
    K.tap(hand, g.cx(4), g.cy(6), () => { clearDots(); p.style.boxShadow = ''; p.style.transition = 'left .6s,top .6s'; mv(p, 4, 6); });
    K.wait(1100);
  }

  function dailyLockScene(K) {
    const cal = K.box(30, 30, 70, 80, `border-radius:14px;background:${C.cell};font-size:34px;flex-direction:column`, '📅');
    const lock = K.box(160, 40, 70, 70, `font-size:40px`, '🔒');
    const lab = K.label(0, 140, W, '📚 ' + T('Çalışma seansı'), `color:${C.dim}`);
    K.q(500, () => K.pop(cal));
    K.q(700, () => { lab.style.color = C.green; lab.textContent = '✅ ' + T('Çalışma seansı'); K.pop(lab); });
    K.q(500, () => { lock.textContent = '🔓'; K.pop(lock); });
    K.q(300, () => K.floatText(195, 50, '🎟️ ' + T('Biletsiz'), C.green));
    K.wait(1400);
  }

  // ------------------------------------------------------------ overlay UI
  function meta(id) {
    if (id === 'chess_puzzle') return { icon: '🧩', name: 'Satranç Bulmacası' };
    const all = [].concat(typeof BREAK_GAMES !== 'undefined' ? BREAK_GAMES : [], typeof BREAK_GAMES_DAILY !== 'undefined' ? BREAK_GAMES_DAILY : []);
    return all.find(g => g.id === id) || { icon: '🎮', name: '' };
  }

  function runStep() {
    clearTimers();
    const ov = document.getElementById('ghOverlay');
    if (!ov || !st.steps) return;
    const stage = ov.querySelector('#ghStage');
    const [cap, scene] = st.steps[st.step];
    ov.querySelector('.gh-cap').innerHTML = T(cap);
    ov.querySelectorAll('.gh-dot').forEach((d, i) => d.classList.toggle('on', i === st.step));
    const last = st.step === st.steps.length - 1;
    ov.querySelector('[data-gh=prev]').disabled = st.step === 0;
    ov.querySelector('[data-gh=next]').textContent = last ? (st.guide ? '✓ ' + T('Anladım') : st.midGame ? '▶ ' + T('Oyuna Dön') : '▶ ' + T('Oynamaya Başla')) : T('İleri') + ' ▶';
    const loop = () => {
      stage.innerHTML = '';
      const K = kit(stage);
      try { scene(K); } catch (e) { console.warn('[game_help]', e); }
      K.at(K.t + 900, loop);
    };
    loop();
  }

  function show(id, midGame, onDone, guide) {
    const steps = guide ? guide.steps : GAMES[id];
    if (!steps) { if (onDone) onDone(); return false; }
    injectCss();
    closeGameHelp(true);
    Object.assign(st, { id, steps, step: 0, onDone, midGame, guide });
    const m = guide || meta(id);
    const ov = document.createElement('div');
    ov.id = 'ghOverlay';
    ov.innerHTML = `<div class="gh-card" role="dialog" aria-modal="true">
      <div class="gh-head"><span class="gh-ico">${m.icon}</span><div style="min-width:0"><div class="gh-sub">${T(guide ? guide.sub : 'Nasıl Oynanır?')}</div><div class="gh-title">${m.name}</div></div>
        <button type="button" class="gh-x" data-gh="close" aria-label="${T('Kapat')}">✕</button></div>
      ${guide ? `<button type="button" class="gh-top" data-gh="top">${T(guide.top)}</button>` : ''}
      <div id="ghStage"></div>
      <p class="gh-cap"></p>
      <div class="gh-dots">${steps.map((_, i) => `<button type="button" class="gh-dot" data-i="${i}" aria-label="${i + 1}"></button>`).join('')}</div>
      <div class="gh-btns"><button type="button" class="gh-btn" data-gh="prev">◀ ${T('Geri')}</button><button type="button" class="gh-btn pri" data-gh="next"></button></div>
    </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.gh === 'close') closeGameHelp();
      else if (b.dataset.gh === 'top') { closeGameHelp(); guide.onTop(); }
      else if (b.dataset.gh === 'prev' && st.step > 0) { st.step--; runStep(); }
      else if (b.dataset.gh === 'next') { if (st.step < st.steps.length - 1) { st.step++; runStep(); } else closeGameHelp(); }
      else if (b.dataset.i != null) { st.step = +b.dataset.i; runStep(); }
    });
    // Swipe between steps.
    let sx = null;
    ov.addEventListener('pointerdown', e => { sx = e.clientX; });
    ov.addEventListener('pointerup', e => {
      if (sx == null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) < 50) return;
      if (dx < 0 && st.step < st.steps.length - 1) { st.step++; runStep(); }
      else if (dx > 0 && st.step > 0) { st.step--; runStep(); }
    });
    if (typeof _bg !== 'undefined' && midGame) _bg.paused = true;
    runStep();
    return true;
  }

  // silent=true: tear down without running the "continue" callback.
  window.closeGameHelp = function (silent) {
    clearTimers();
    const ov = document.getElementById('ghOverlay');
    if (ov) ov.remove();
    const cb = st.onDone;
    st.onDone = null; st.steps = null;
    if (typeof _bg !== 'undefined') _bg.paused = false;
    if (!silent && cb) cb();
  };

  window.openGameHelp = function (id) {
    id = id || (typeof _bg !== 'undefined' ? _bg.helpId || _bg.id : null);
    if (!id) return;
    markSeen(id);
    show(id, true, null);
  };

  // Called by openBreakGame: returns true if the sheet was shown (the game
  // then starts from onDone when it is closed).
  window.gameHelpFirstRun = function (id, onDone) {
    if (seenAll()[id] || !GAMES[id]) return false;
    markSeen(id);
    return show(id, false, onDone);
  };

  // js/app_guide.js aynı sahne takımını kullanır.
  window.openGuideSheet = guide => show(null, false, null, guide);
  window.GUIDE_KIT = { C, T, W, H };
  window.GAME_HELP_STEPS = GAMES;
})();
