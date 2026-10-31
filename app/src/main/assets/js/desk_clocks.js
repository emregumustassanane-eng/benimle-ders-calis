// =========================================================================
// DESK CLOCKS — 15 digital + 15 analog pixel-art desk clocks for the room
// scene. Bodies are painted once on a small cell grid (same look as the
// pets: auto edge shading + dark 1px outline) and cached as offscreen
// canvases; each call only draws the live digits / Time-Timer wedge + hands.
// All drawing is integer fillRect — no arcs, text or smoothing.
// Public API: DESK_CLOCK_STYLES, drawDeskClock, renderDeskClockPreview,
//             getDeskClockFootprint.
// =========================================================================
const __deskClockApi = (function () {
  const OUT = '#2a1f24';

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  // ---- Cell grid painter (same idea as the pet grid) ----
  function makeGrid(w, h) {
    const cells = Array.from({ length: h }, () => Array(w).fill(null));
    const g = {
      w, h, cells,
      set(x, y, c) {
        x = Math.round(x); y = Math.round(y);
        if (x >= 0 && y >= 0 && x < w && y < h) cells[y][x] = c;
      },
      get(x, y) { return (x >= 0 && y >= 0 && x < w && y < h) ? cells[y][x] : null; },
      rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) g.set(x + i, y + j, c); },
      // Rect with cut corners (rad 1 = single corner pixel, rad 2 = 3 pixels).
      rrect(x, y, rw, rh, c, rad = 1) {
        for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
          const dx = Math.min(i, rw - 1 - i), dy = Math.min(j, rh - 1 - j);
          if (dx + dy < rad) continue;
          g.set(x + i, y + j, c);
        }
      },
      ell(cx, cy, rx, ry, c) {
        for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
          for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
            const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
            if (dx * dx + dy * dy <= 1) g.set(x, y, c);
          }
      },
      // Disc around an integer center pixel (odd diameter, crisp & symmetric).
      disc(cx, cy, r, c) {
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
          const dx = x - cx, dy = y - cy;
          if (dx * dx + dy * dy <= r * r + r * 0.8) g.set(x, y, c);
        }
      },
      poly(pts, c) {
        const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
          for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
            const px = x + 0.5, py = y + 0.5;
            let inside = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
              const [xi, yi] = pts[i], [xj, yj] = pts[j];
              if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
            }
            if (inside) g.set(x, y, c);
          }
      },
      dots(list, c, size = 1) { list.forEach(([x, y]) => g.rect(x, y, size, size, c)); },
      line(x0, y0, x1, y1, c) { bresenham(x0, y0, x1, y1, (x, y) => g.set(x, y, c)); },
      // Box bevel: lighter top/left edge, darker bottom/right edge of the
      // pixels currently painted `base` inside the given rect.
      bevel(x, y, rw, rh, base, amt = 0.22) {
        const lt = shade(base, amt), dk = shade(base, -amt), mark = [];
        for (let i = x; i < x + rw; i++) {
          let top = -1, bot = -1;
          for (let j = y; j < y + rh; j++) if (g.get(i, j) === base) { if (top < 0) top = j; bot = j; }
          if (top >= 0) { mark.push([i, top, lt]); mark.push([i, bot, dk]); }
        }
        for (let j = y; j < y + rh; j++) {
          let l = -1, r = -1;
          for (let i = x; i < x + rw; i++) if (g.get(i, j) === base) { if (l < 0) l = i; r = i; }
          if (l >= 0) { mark.push([l, j, lt]); mark.push([r, j, dk]); }
        }
        mark.forEach(([i, j, c]) => g.set(i, j, c));
      }
    };
    return g;
  }

  function bresenham(x0, y0, x1, y1, plot) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      plot(x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // Auto edge shading for round colors, then dark outline around everything.
  function finishGrid(g, shadeList) {
    const c = g.cells, todo = [];
    if (shadeList && shadeList.length) {
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const col = c[y][x];
        if (!col || !shadeList.includes(col)) continue;
        if (g.get(x, y + 1) === null || g.get(x + 1, y) === null) todo.push([x, y, shade(col, -0.2)]);
        else if (g.get(x, y - 1) === null || g.get(x - 1, y) === null) todo.push([x, y, shade(col, 0.22)]);
      }
      todo.forEach(([x, y, col]) => { c[y][x] = col; });
    }
    const out = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (c[y][x] !== null) continue;
      if (g.get(x - 1, y) || g.get(x + 1, y) || g.get(x, y - 1) || g.get(x, y + 1)) out.push([x, y]);
    }
    out.forEach(([x, y]) => { c[y][x] = OUT; });
  }

  // ---- Pixel fonts ----
  const FONT_ROUND = {
    0: ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
    1: ['..#.', '.##.', '..#.', '..#.', '..#.', '..#.', '.###'],
    2: ['.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'],
    3: ['.##.', '#..#', '...#', '.##.', '...#', '#..#', '.##.'],
    4: ['..#.', '.##.', '#.#.', '#.#.', '####', '..#.', '..#.'],
    5: ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'],
    6: ['.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'],
    7: ['####', '...#', '...#', '..#.', '..#.', '.#..', '.#..'],
    8: ['.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'],
    9: ['.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.']
  };
  const FONT_TINY = {
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
    4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
    6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'],
    8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###']
  };
  // 4x7 seven-segment: a top, b upper-right, c lower-right, d bottom,
  // e lower-left, f upper-left, g middle.
  const SEG_PIX = {
    a: [[1, 0], [2, 0]], b: [[3, 1], [3, 2]], c: [[3, 4], [3, 5]], d: [[1, 6], [2, 6]],
    e: [[0, 4], [0, 5]], f: [[0, 1], [0, 2]], g: [[1, 3], [2, 3]]
  };
  const SEG_ON = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  // Lit segments plus the joining corner pixels, so digits read as solid strokes.
  function segPixels(on) {
    const has = k => on.includes(k), px = [];
    for (const s of on) px.push(...SEG_PIX[s]);
    if (has('a') && has('f')) px.push([0, 0]);
    if (has('a') && has('b')) px.push([3, 0]);
    if ((has('g') && (has('f') || has('e'))) || (has('f') && has('e'))) px.push([0, 3]);
    if ((has('g') && (has('b') || has('c'))) || (has('b') && has('c'))) px.push([3, 3]);
    if (has('d') && has('e')) px.push([0, 6]);
    if (has('d') && has('c')) px.push([3, 6]);
    return px;
  }
  function glyphPixels(font, d) {
    if (font === 'seg') return segPixels(SEG_ON[d]);
    const rows = (font === 'tiny' ? FONT_TINY : FONT_ROUND)[d], px = [];
    rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') px.push([x, y]); });
    return px;
  }
  const fontW = f => (f === 'tiny' ? 3 : 4);
  const fontH = f => (f === 'tiny' ? 5 : 7);

  // ---- Shared analog dial painter ----
  function dialBody(g, cx, cy, r, rim, face, rimR) {
    g.disc(cx, cy, rimR || r + 1, rim);
    g.disc(cx, cy, r, face);
  }

  // =====================================================================
  // STYLE DEFINITIONS
  // Digital: disp = { x, y, w, h, font, on, ghost, halo, slots?, colon?, post? }
  // Analog:  dial = { cx, cy, r, tick, tickMain, handM, handS }
  // =====================================================================
  const WORK = '#d9603f', BREAK = '#7fae6a';
  const S = [];

  // ---------------- DIGITAL ----------------
  S.push({
    id: 'd_wood', name: 'Retro Ahşap LED', type: 'digital', price: 0, w: 29, h: 15,
    shade: [],
    body(g) {
      const wood = '#a8673a';
      g.rrect(1, 1, 27, 12, wood, 2); g.bevel(1, 1, 27, 12, wood);
      g.rect(2, 12, 25, 1, shade(wood, -0.25));
      g.rect(3, 2, 23, 1, shade(wood, -0.35));
      g.rect(3, 3, 23, 9, '#1a0f0c');
      g.rect(4, 12, 4, 1, shade(wood, -0.1)); g.rect(18, 12, 6, 1, shade(wood, -0.1));
      g.rect(3, 13, 3, 1, '#6b3f25'); g.rect(23, 13, 3, 1, '#6b3f25');
    },
    disp: { x: 3, y: 3, w: 23, h: 9, font: 'seg', on: '#ffb347', ghost: '#26150f', halo: 'rgba(255,150,50,0.16)' }
  });

  S.push({
    id: 'd_pink', name: 'Pastel Pembe Küp', type: 'digital', price: 150, w: 27, h: 17,
    shade: [],
    body(g) {
      const pink = '#f4a7c0';
      g.dots([[3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [3, 3], [4, 3], [5, 3], [4, 4]], '#e0446e');
      g.rrect(1, 4, 25, 12, pink, 2); g.bevel(1, 4, 25, 12, pink);
      g.rect(3, 5, 21, 1, shade(pink, 0.35));
      g.rect(2, 6, 23, 9, '#fde4ec');
      g.rect(2, 6, 23, 1, shade('#fde4ec', -0.12));
    },
    disp: { x: 2, y: 6, w: 23, h: 9, font: 'round', on: '#9b2f55', ghost: null, halo: null }
  });

  S.push({
    id: 'd_mint_bells', name: 'Nane Zilli Çalar', type: 'digital', price: 200, w: 29, h: 19,
    shade: ['#e8c25a', '#8fd3b6'],
    body(g) {
      g.rect(14, 1, 1, 4, '#8a7a5a'); g.rect(13, 1, 3, 1, '#8a7a5a');
      g.ell(6.5, 5, 4, 3.5, '#e8c25a'); g.ell(22.5, 5, 4, 3.5, '#e8c25a');
      g.rrect(1, 6, 27, 11, '#8fd3b6', 2);
      g.rect(2, 7, 25, 9, '#8fd3b6');
      g.rect(3, 7, 23, 9, '#d9f2e4');
      g.rect(3, 7, 23, 1, '#bfe3d0');
      g.rect(3, 17, 3, 1, '#4f9a7c'); g.rect(23, 17, 3, 1, '#4f9a7c');
    },
    disp: { x: 3, y: 7, w: 23, h: 9, font: 'seg', on: '#1f4d3c', ghost: '#cfeadc', halo: null }
  });

  S.push({
    id: 'd_nixie', name: 'Nixie Tüp', type: 'digital', price: 650, w: 31, h: 20,
    shade: [],
    body(g) {
      const glass = '#5a6b7a', inner = '#1d2329';
      [2, 8, 17, 23].forEach(x => {
        g.rrect(x, 2, 6, 13, glass, 2);
        g.rect(x + 1, 4, 4, 10, inner);
        g.rect(x + 2, 1, 2, 1, glass);
        g.set(x + 1, 3, '#a9bccb');
      });
      g.rrect(14, 6, 3, 9, glass, 1); g.rect(15, 7, 1, 7, inner);
      const wood = '#6b3f25';
      g.rect(1, 15, 29, 4, wood); g.bevel(1, 15, 29, 4, wood);
      g.dots([[4, 17], [26, 17]], '#d9a940');
    },
    disp: {
      x: 2, y: 4, w: 27, h: 10, font: 'round', on: '#ff8a3d', ghost: '#3a2a22', halo: 'rgba(255,120,40,0.28)',
      slots: [[3, 6], [9, 6], [18, 6], [24, 6]], colon: [15, 6],
      clip: [[3, 4, 4, 10], [9, 4, 4, 10], [18, 4, 4, 10], [24, 4, 4, 10], [15, 7, 1, 7]]
    }
  });

  S.push({
    id: 'd_lcd_calc', name: 'Hesap Makinesi LCD', type: 'digital', price: 250, w: 27, h: 21,
    shade: [],
    body(g) {
      const b = '#cfc6b4';
      g.rrect(1, 1, 25, 19, b, 1); g.bevel(1, 1, 25, 19, b);
      g.rect(2, 2, 23, 10, '#5d564a');
      g.rect(3, 3, 21, 8, '#9fb58a');
      [3, 9, 15, 21].forEach((x, i) => {
        [13, 16].forEach((y, j) => {
          const col = (i === 3 && j === 1) ? '#e0884a' : '#7a7266';
          g.rect(x, y, 3, 2, col); g.rect(x, y + 1, 3, 1, shade(col, -0.25));
        });
      });
    },
    disp: { x: 3, y: 3, w: 21, h: 8, font: 'seg', on: '#26331f', ghost: '#9ab186', halo: null }
  });

  S.push({
    id: 'd_radio', name: 'Kaset Radyo', type: 'digital', price: 350, w: 31, h: 19,
    shade: [],
    body(g) {
      const red = '#c74b4b', dark = '#3a3a44';
      g.rect(8, 1, 15, 1, dark); g.rect(8, 1, 1, 3, dark); g.rect(22, 1, 1, 3, dark);
      g.rrect(1, 3, 29, 15, red, 2); g.bevel(1, 3, 29, 15, red);
      g.rect(3, 4, 25, 9, '#3a1f1f');
      g.rect(4, 4, 23, 9, '#1d2a2a');
      [7, 23].forEach(x => { g.disc(x, 15, 2, '#3a2a2a'); g.set(x, 15, '#7a6a6a'); g.set(x - 1, 14, '#5a4a4a'); });
      g.rect(11, 14, 9, 3, '#e9d9b0'); g.dots([[13, 15], [17, 15]], '#3a2a2a');
    },
    disp: { x: 4, y: 4, w: 23, h: 9, font: 'seg', on: '#7fe0c9', ghost: '#1f322f', halo: 'rgba(120,230,200,0.14)' }
  });

  S.push({
    id: 'd_handheld', name: 'Cep Oyun Konsolu', type: 'digital', price: 450, w: 23, h: 22,
    shade: [],
    body(g) {
      const b = '#c9c3d6';
      g.rrect(1, 1, 21, 20, b, 2); g.bevel(1, 1, 21, 20, b);
      g.rrect(2, 2, 19, 10, '#4a4458', 1);
      g.rect(3, 3, 17, 8, '#9bbc6f');
      g.set(3, 3, '#b4d088');
      g.rect(6, 13, 2, 6, '#3a3546'); g.rect(4, 15, 6, 2, '#3a3546');
      g.disc(15, 17, 1, '#d9546f'); g.disc(18, 14, 1, '#d9546f');
      g.rect(9, 19, 2, 1, '#8a8498'); g.rect(12, 19, 2, 1, '#8a8498');
    },
    disp: { x: 3, y: 3, w: 17, h: 8, font: 'tiny', on: '#2f4a1f', ghost: null, halo: null }
  });

  S.push({
    id: 'd_cat', name: 'Kara Kedi Saat', type: 'digital', price: 300, w: 31, h: 18,
    shade: ['#3b3346'],
    body(g) {
      const fur = '#3b3346';
      g.rect(28, 9, 2, 5, fur); g.rect(29, 6, 1, 3, fur);
      g.poly([[1, 9], [3, 1], [11, 6]], fur); g.poly([[28, 9], [26, 1], [18, 6]], fur);
      g.poly([[3.5, 6], [4, 3], [8, 6]], '#f59aa8'); g.poly([[25.5, 6], [25, 3], [21, 6]], '#f59aa8');
      g.rrect(1, 5, 27, 11, fur, 2);
      g.rect(3, 6, 23, 9, '#1f1a24');
      g.rect(4, 15, 4, 1, '#e9e1f0'); g.rect(20, 15, 4, 1, '#e9e1f0');
    },
    disp: { x: 3, y: 6, w: 23, h: 9, font: 'seg', on: '#ffd27a', ghost: '#29232f', halo: 'rgba(255,210,122,0.14)' }
  });

  S.push({
    id: 'd_cloud', name: 'Pamuk Bulut', type: 'digital', price: 250, w: 31, h: 16,
    shade: ['#eef3fa'],
    body(g) {
      const c = '#eef3fa';
      g.ell(8.5, 6, 6, 5, c); g.ell(16.5, 4.5, 6.5, 4, c); g.ell(23.5, 6.5, 5.5, 4.5, c);
      g.rrect(1, 6, 29, 9, c, 2);
      g.rect(4, 6, 23, 9, '#cfe3f5');
      g.rect(2, 11, 2, 1, '#f5b3c4'); g.rect(27, 11, 2, 1, '#f5b3c4');
    },
    disp: { x: 4, y: 6, w: 23, h: 9, font: 'round', on: '#2d4a7a', ghost: null, halo: null }
  });

  S.push({
    id: 'd_moon', name: 'Ay Işığı', type: 'digital', price: 400, w: 30, h: 20,
    shade: ['#2b3266'],
    body(g) {
      g.ell(6.5, 5.5, 4.5, 4.5, '#ffe28a');
      g.ell(8.5, 4, 3.5, 3.5, null);
      g.dots([[24, 2], [27, 5], [20, 3]], '#ffe28a');
      g.dots([[17, 1], [28, 2]], '#c9d2ff');
      g.rrect(1, 8, 28, 11, '#2b3266', 2);
      g.rect(3, 9, 24, 9, '#151a3a');
    },
    disp: { x: 3, y: 9, w: 24, h: 9, font: 'round', on: '#ffe28a', ghost: null, halo: 'rgba(255,225,130,0.22)' }
  });

  S.push({
    id: 'd_flip', name: 'Pirinç Flip Saat', type: 'digital', price: 700, w: 31, h: 17,
    shade: [],
    body(g) {
      const brass = '#c9a24a';
      g.rrect(1, 1, 29, 14, brass, 1); g.bevel(1, 1, 29, 14, brass);
      g.rect(2, 2, 27, 12, '#3a2c22');
      [2, 8, 17, 23].forEach(x => {
        g.rect(x, 3, 6, 5, '#3a3a42'); g.rect(x, 8, 6, 5, '#2b2b31'); g.rect(x + 5, 3, 1, 10, '#24242a');
      });
      g.rect(4, 15, 23, 1, shade(brass, -0.3));
    },
    disp: {
      x: 3, y: 3, w: 25, h: 10, font: 'round', on: '#f3efe6', ghost: null, halo: null,
      slots: [[3, 4], [9, 4], [18, 4], [24, 4]], colon: [15, 4],
      pre(ctx, x0, y0) {
        ctx.fillStyle = '#18181c';
        [2, 8, 17, 23].forEach(x => ctx.fillRect(x0 + x, y0 + 8, 5, 1));
      }
    }
  });

  S.push({
    id: 'd_neon', name: 'Neon Siber', type: 'digital', price: 550, w: 30, h: 15,
    shade: [],
    body(g) {
      g.rrect(1, 1, 28, 13, '#141024', 2);
      g.rrect(2, 2, 26, 11, '#ff4fb8', 1);
      g.rect(3, 3, 24, 9, '#0b0816');
    },
    disp: { x: 3, y: 3, w: 24, h: 9, font: 'seg', on: '#5ef2ff', ghost: '#0f1a24', halo: 'rgba(94,242,255,0.18)' }
  });

  S.push({
    id: 'd_mushroom', name: 'Mantar Saat', type: 'digital', price: 350, w: 29, h: 21,
    shade: ['#d94a3a'],
    body(g) {
      g.ell(14.5, 9, 13.5, 8, '#d94a3a');
      g.disc(7, 4, 1, '#fff4e2'); g.disc(15, 3, 1, '#fff4e2'); g.disc(22, 5, 1, '#fff4e2');
      g.dots([[11, 6], [19, 7], [4, 7]], '#fff4e2');
      g.rrect(2, 8, 25, 12, '#f3e3c4', 1);
      g.rect(3, 8, 23, 1, shade('#d94a3a', -0.35));
      g.rect(3, 10, 23, 9, '#5a3a2a');
      g.rect(2, 19, 25, 1, shade('#f3e3c4', -0.2));
    },
    disp: { x: 3, y: 10, w: 23, h: 9, font: 'round', on: '#ffe9b0', ghost: null, halo: 'rgba(255,233,176,0.18)' }
  });

  S.push({
    id: 'd_books', name: 'Kitap Yığını', type: 'digital', price: 300, w: 31, h: 21,
    shade: [],
    body(g) {
      const box = '#e8dcc4';
      g.rrect(3, 1, 25, 11, box, 1); g.bevel(3, 1, 25, 11, box);
      g.rect(4, 2, 23, 9, '#2a2420');
      const b1 = '#c2703d', b2 = '#4f7a9a';
      g.rect(3, 12, 25, 4, b1); g.bevel(3, 12, 25, 4, b1);
      g.rect(26, 13, 1, 2, '#f6ecd6'); g.rect(8, 12, 1, 4, '#f2d36b');
      g.rect(1, 16, 29, 4, b2); g.bevel(1, 16, 29, 4, b2);
      g.rect(2, 17, 1, 2, '#f6ecd6'); g.rect(22, 16, 2, 4, '#e8c25a');
    },
    disp: { x: 4, y: 2, w: 23, h: 9, font: 'seg', on: '#f5c46b', ghost: '#2f2823', halo: 'rgba(245,196,107,0.12)' }
  });

  S.push({
    id: 'd_tv', name: 'Mini Retro TV', type: 'digital', price: 500, w: 31, h: 22,
    shade: [],
    body(g) {
      g.line(13, 5, 9, 1, '#55555f'); g.line(17, 5, 21, 1, '#55555f');
      g.dots([[8, 0], [22, 0]], '#e0884a');
      const wood = '#b07a4a';
      g.rrect(1, 5, 29, 16, wood, 2); g.bevel(1, 5, 29, 16, wood);
      g.rrect(2, 7, 23, 11, '#1b2620', 2);
      g.rect(3, 8, 21, 9, '#26382e');
      g.disc(27, 9, 1, '#e8c25a'); g.disc(27, 13, 1, '#e8c25a');
      g.dots([[26, 16], [28, 16], [27, 17], [26, 18], [28, 18]], shade(wood, -0.35));
      g.rect(4, 20, 3, 1, '#6b3f25'); g.rect(24, 20, 3, 1, '#6b3f25');
    },
    disp: {
      x: 2, y: 8, w: 23, h: 9, font: 'round', on: '#b8f5b0', ghost: null, halo: 'rgba(184,245,176,0.22)',
      clip: [[3, 8, 21, 9]],
      post(ctx, x0, y0) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let y = 9; y <= 16; y += 2) ctx.fillRect(x0 + 3, y0 + y, 21, 1);
      }
    }
  });

  // ---------------- ANALOG ----------------
  S.push({
    id: 'a_bells', name: 'İkiz Zilli Çalar', type: 'analog', price: 0, w: 25, h: 26,
    shade: ['#d24b4b', '#e8c25a'],
    body(g) {
      g.rect(11, 1, 3, 1, '#8a7a5a'); g.rect(12, 2, 1, 3, '#8a7a5a');
      g.ell(5.5, 4.5, 3.5, 3, '#e8c25a'); g.ell(19.5, 4.5, 3.5, 3, '#e8c25a');
      g.rect(5, 22, 3, 3, '#6a2a2a'); g.rect(17, 22, 3, 3, '#6a2a2a');
      dialBody(g, 12, 14, 8, '#d24b4b', '#fdf3df');
    },
    dial: { cx: 12, cy: 14, r: 8 }
  });

  S.push({
    id: 'a_wood', name: 'Yuvarlak Ahşap', type: 'analog', price: 150, w: 25, h: 26,
    shade: ['#a8673a'],
    body(g) {
      const base = '#7a4a2a';
      g.rect(11, 20, 3, 3, shade(base, -0.1));
      g.rect(6, 22, 13, 3, base); g.bevel(6, 22, 13, 3, base);
      dialBody(g, 12, 11, 8, '#a8673a', '#f6ead2', 10);
    },
    dial: { cx: 12, cy: 11, r: 8 }
  });

  S.push({
    id: 'a_cat', name: 'Kuyruklu Kedi', type: 'analog', price: 300, w: 26, h: 28,
    shade: ['#3b3346'],
    body(g) {
      const fur = '#3b3346';
      g.dots([[21, 24], [22, 22], [23, 20], [23, 18]], fur, 2);
      g.poly([[6, 8], [7, 1], [11, 4]], fur); g.poly([[18, 8], [17, 1], [13, 4]], fur);
      g.poly([[7.5, 5], [8, 2.5], [10, 4.5]], '#f59aa8'); g.poly([[16.5, 5], [16, 2.5], [14, 4.5]], '#f59aa8');
      g.disc(12, 7, 5, fur);
      g.disc(12, 18, 8, fur);
      g.disc(12, 18, 6, '#fdf3df');
      g.rect(9, 6, 2, 1, '#ffd27a'); g.rect(14, 6, 2, 1, '#ffd27a');
      g.set(12, 8, '#f59aa8');
      g.rect(6, 25, 3, 1, '#e9e1f0'); g.rect(16, 25, 3, 1, '#e9e1f0');
    },
    dial: { cx: 12, cy: 18, r: 6 }
  });

  S.push({
    id: 'a_owl', name: 'Bilge Baykuş', type: 'analog', price: 350, w: 25, h: 28,
    shade: ['#8a6243'],
    body(g) {
      const b = '#8a6243';
      g.poly([[3, 7], [3, 1], [8, 4]], b); g.poly([[22, 7], [22, 1], [17, 4]], b);
      g.ell(12.5, 15, 11, 11.5, b);
      g.disc(7, 7, 3, '#ead4ae'); g.disc(18, 7, 3, '#ead4ae');
      g.disc(7, 7, 1, '#1f1a2b'); g.disc(18, 7, 1, '#1f1a2b');
      g.set(6, 6, '#ffffff'); g.set(17, 6, '#ffffff');
      g.poly([[11.5, 8], [13.5, 8], [12.5, 11]], '#f2a43a');
      dialBody(g, 12, 18, 6, '#6b4a32', '#fbf1dc');
      g.rect(8, 26, 3, 1, '#f2a43a'); g.rect(14, 26, 3, 1, '#f2a43a');
    },
    dial: { cx: 12, cy: 18, r: 6 }
  });

  S.push({
    id: 'a_sun', name: 'Güneş', type: 'analog', price: 250, w: 25, h: 26,
    shade: ['#f0a030'],
    body(g) {
      const ray = '#ffd04a';
      g.rect(11, 1, 3, 2, ray); g.rect(1, 11, 2, 3, ray); g.rect(22, 11, 2, 3, ray);
      g.disc(5, 5, 1, ray); g.disc(19, 5, 1, ray); g.disc(4, 19, 1, ray); g.disc(20, 19, 1, ray);
      g.rect(10, 21, 5, 2, '#7a4a2a'); g.rect(7, 23, 11, 2, '#5a3a28');
      dialBody(g, 12, 12, 8, '#f0a030', '#fff2c4');
    },
    dial: { cx: 12, cy: 12, r: 8 }
  });

  S.push({
    id: 'a_pocket', name: 'Cep Saati Standı', type: 'analog', price: 600, w: 25, h: 28,
    shade: ['#d9a940'],
    body(g) {
      const wood = '#6b3f25';
      g.rect(19, 3, 2, 22, shade(wood, 0.1)); g.rect(11, 2, 10, 2, shade(wood, 0.1));
      g.rect(12, 4, 1, 2, '#8a7a5a');
      g.rect(3, 25, 19, 2, wood); g.bevel(3, 25, 19, 2, wood);
      g.rect(11, 5, 3, 2, '#d9a940'); g.set(12, 5, '#8a6a20');
      dialBody(g, 12, 15, 7, '#d9a940', '#fbf4e2');
    },
    dial: { cx: 12, cy: 15, r: 7 }
  });

  S.push({
    id: 'a_house', name: 'Guguk Evi', type: 'analog', price: 550, w: 25, h: 28,
    shade: [],
    body(g) {
      const wall = '#d9a46a', roof = '#7a3f2a';
      g.rect(3, 9, 19, 16, wall); g.bevel(3, 9, 19, 16, wall);
      g.poly([[1, 10], [12.5, 1], [24, 10]], roof);
      g.rect(11, 5, 3, 3, '#2a1a14'); g.set(12, 7, '#e8c25a');
      g.dots([[4, 11], [20, 11]], '#5aa54a');
      dialBody(g, 12, 17, 6, '#5a3a28', '#fbf1dc');
      g.rect(2, 25, 21, 2, '#5a3a28');
    },
    dial: { cx: 12, cy: 17, r: 6 }
  });

  S.push({
    id: 'a_mint', name: 'Nane Retro', type: 'analog', price: 200, w: 25, h: 25,
    shade: ['#7fcfb0'],
    body(g) {
      g.rect(10, 1, 5, 2, '#4f9a7c');
      g.rect(6, 20, 2, 4, '#4f9a7c'); g.rect(17, 20, 2, 4, '#4f9a7c');
      dialBody(g, 12, 12, 8, '#7fcfb0', '#fdf8ec', 10);
    },
    dial: { cx: 12, cy: 12, r: 8 }
  });

  S.push({
    id: 'a_lunar', name: 'Ay Dede', type: 'analog', price: 450, w: 25, h: 26,
    shade: ['#b8c0d8'],
    body(g) {
      g.rect(10, 21, 5, 2, '#5a5f78'); g.rect(7, 23, 11, 2, '#3a3f58');
      dialBody(g, 12, 12, 8, '#b8c0d8', '#232a5a');
      g.ell(4.5, 4.5, 3.5, 3.5, '#ffe28a'); g.ell(6, 3.5, 2.6, 2.6, null);
      g.dots([[21, 2], [23, 6], [19, 1]], '#ffe28a');
    },
    dial: { cx: 12, cy: 12, r: 8, tick: '#6a74b8', tickMain: '#c9d2ff', handM: '#f3efe6', handS: '#ffd04a' }
  });

  S.push({
    id: 'a_flower', name: 'Papatya Saksı', type: 'analog', price: 300, w: 25, h: 28,
    shade: ['#f49ac1', '#c2703d'],
    body(g) {
      const petal = '#f49ac1';
      g.rect(12, 18, 1, 7, '#5aa54a');
      g.poly([[12, 22], [17, 19], [16, 22]], '#5aa54a'); g.poly([[12, 23], [7, 20], [8, 23]], '#5aa54a');
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        g.disc(Math.round(12 + Math.sin(a) * 8), Math.round(11 - Math.cos(a) * 8), 2, petal);
      }
      g.rect(8, 24, 9, 3, '#c2703d'); g.rect(7, 24, 11, 1, '#c2703d');
      dialBody(g, 12, 11, 6, '#e0b030', '#fff8e6');
    },
    dial: { cx: 12, cy: 11, r: 6 }
  });

  S.push({
    id: 'a_deco', name: 'Art Deco Pirinç', type: 'analog', price: 800, w: 25, h: 27,
    shade: [],
    body(g) {
      const brass = '#c9a24a', black = '#2b2b30';
      g.poly([[2, 13], [12.5, 1], [23, 13]], brass);
      g.line(12, 2, 12, 12, shade(brass, -0.3)); g.line(5, 10, 12, 12, shade(brass, -0.3)); g.line(19, 10, 12, 12, shade(brass, -0.3));
      g.disc(12, 12, 10, brass);
      g.disc(12, 12, 9, black);
      g.disc(12, 12, 8, '#f6ecd6');
      g.rect(7, 22, 11, 2, brass); g.bevel(7, 22, 11, 2, brass);
      g.rect(4, 24, 17, 2, black);
    },
    dial: { cx: 12, cy: 12, r: 8 }
  });

  S.push({
    id: 'a_hourglass', name: 'Kum Saatli Kadran', type: 'analog', price: 650, w: 25, h: 28,
    shade: ['#8a5a3a'],
    body(g) {
      const wood = '#7a4a2a';
      g.rect(5, 18, 15, 2, wood); g.rect(5, 25, 15, 2, wood);
      g.rect(5, 20, 1, 5, wood); g.rect(19, 20, 1, 5, wood);
      g.poly([[7, 20], [18, 20], [12.5, 22.6]], '#cfe6ee'); g.poly([[12.5, 22.4], [7, 25], [18, 25]], '#cfe6ee');
      g.rect(9, 24, 7, 1, '#e8c25a'); g.rect(11, 23, 3, 1, '#e8c25a'); g.rect(12, 21, 1, 2, '#e8c25a');
      g.rect(10, 20, 5, 1, '#e8c25a');
      dialBody(g, 12, 9, 7, '#8a5a3a', '#fbf1dc');
    },
    dial: { cx: 12, cy: 9, r: 7 }
  });

  S.push({
    id: 'a_frog', name: 'Kurbağa', type: 'analog', price: 350, w: 25, h: 26,
    shade: ['#6cbf5a'],
    body(g) {
      const green = '#6cbf5a';
      g.disc(6, 5, 3, green); g.disc(18, 5, 3, green);
      g.disc(12, 15, 9, green);
      g.disc(6, 5, 1, '#ffffff'); g.disc(18, 5, 1, '#ffffff');
      g.set(6, 5, '#1f1a2b'); g.set(18, 5, '#1f1a2b');
      g.rect(4, 23, 4, 2, shade(green, -0.15)); g.rect(17, 23, 4, 2, shade(green, -0.15));
      g.rect(4, 13, 2, 1, '#f59aa8'); g.rect(19, 13, 2, 1, '#f59aa8');
      dialBody(g, 12, 16, 6, shade(green, -0.2), '#fdf8ec');
    },
    dial: { cx: 12, cy: 16, r: 6 }
  });

  S.push({
    id: 'a_lantern', name: 'Fener Saat', type: 'analog', price: 500, w: 25, h: 27,
    shade: [],
    body(g) {
      const iron = '#3a3a44';
      g.rect(10, 1, 5, 1, iron); g.rect(9, 2, 1, 2, iron); g.rect(15, 2, 1, 2, iron);
      g.poly([[4, 8], [8, 4], [17, 4], [21, 8]], iron);
      g.rect(5, 8, 15, 16, iron);
      g.rect(6, 9, 13, 14, '#f7c46a');
      g.rect(6, 9, 13, 1, '#ffe2a0');
      dialBody(g, 12, 16, 5, iron, '#fdf3df');
      g.rect(4, 24, 17, 2, iron); g.bevel(4, 24, 17, 2, iron);
    },
    dial: { cx: 12, cy: 16, r: 5 }
  });

  S.push({
    id: 'a_planet', name: 'Halkalı Gezegen', type: 'analog', price: 700, w: 26, h: 26,
    shade: ['#8a6bd1'],
    body(g) {
      const ring = '#f2c86a';
      const ringPts = [];
      for (let i = 0; i < 64; i++) {
        const a = i / 64 * Math.PI * 2;
        ringPts.push([Math.round(12 + Math.cos(a) * 11), Math.round(12 + Math.sin(a) * 2.6 - Math.cos(a) * 2)]);
      }
      ringPts.forEach(([x, y]) => { g.set(x, y, ring); g.set(x, y + 1, shade(ring, -0.2)); });
      g.rect(10, 21, 5, 2, '#5a3a28'); g.rect(7, 23, 11, 2, '#3a2a20');
      dialBody(g, 12, 12, 7, '#8a6bd1', '#f6ead2', 9);
      ringPts.forEach(([x, y]) => {
        const dx = x - 12, dy = y - 12;
        if (dx * dx + dy * dy > 56 && y >= 12) { g.set(x, y, ring); g.set(x, y + 1, shade(ring, -0.2)); }
      });
    },
    dial: { cx: 12, cy: 12, r: 7 }
  });

  // =====================================================================
  // CACHE + RENDER
  // =====================================================================
  const byId = {};
  S.forEach(s => { byId[s.id] = s; });
  const cache = {};

  function build(style) {
    if (cache[style.id]) return cache[style.id];
    const g = makeGrid(style.w, style.h);
    style.body(g);
    finishGrid(g, style.shade);
    const cv = document.createElement('canvas');
    cv.width = style.w; cv.height = style.h;
    const c2 = cv.getContext('2d');
    for (let y = 0; y < style.h; y++) for (let x = 0; x < style.w; x++) {
      const col = g.cells[y][x];
      if (!col) continue;
      c2.fillStyle = col; c2.fillRect(x, y, 1, 1);
    }
    const entry = { canvas: cv };
    if (style.type === 'analog') {
      const d = style.dial, rw = d.r - 2, wedge = [], ticks = [];
      for (let y = d.cy - rw; y <= d.cy + rw; y++) for (let x = d.cx - rw; x <= d.cx + rw; x++) {
        const dx = x - d.cx, dy = y - d.cy;
        if (dx * dx + dy * dy > rw * rw + rw * 0.8) continue;
        let a = Math.atan2(dx + 0.001, -dy);
        if (a < 0) a += Math.PI * 2;
        wedge.push([x, y, a]);
      }
      wedge.sort((p, q) => p[2] - q[2]);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        ticks.push([Math.round(d.cx + Math.sin(a) * (d.r - 1)), Math.round(d.cy - Math.cos(a) * (d.r - 1)), i % 3 === 0]);
      }
      entry.wedge = wedge; entry.ticks = ticks;
    }
    cache[style.id] = entry;
    return entry;
  }

  function timeChars(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    if (sec >= 6000) {
      const h = Math.min(9, Math.floor(sec / 3600)), m = Math.floor((sec % 3600) / 60);
      return { digits: [null, h, Math.floor(m / 10), m % 10], hm: true };
    }
    const m = Math.min(99, Math.floor(sec / 60)), s = sec % 60;
    return { digits: [Math.floor(m / 10), m % 10, Math.floor(s / 10), s % 10], hm: false };
  }

  function drawDigital(ctx, x0, y0, style, t) {
    const d = style.disp, font = d.font, fw = fontW(font), fh = fontH(font);
    const { digits, hm } = timeChars(t.remainingSec);
    // Positions: [slot0..3] + colon
    let slots, colon;
    if (d.slots) {
      slots = d.slots; colon = d.colon;
    } else {
      const tw = hm ? fw * 3 + 5 : fw * 4 + 5;
      const tx = d.x + Math.floor((d.w - tw) / 2), ty = d.y + Math.floor((d.h - fh) / 2);
      if (hm) {
        slots = [null, [tx, ty], [tx + fw + 3, ty], [tx + 2 * fw + 4, ty]];
        colon = [tx + fw + 1, ty];
      } else {
        slots = [[tx, ty], [tx + fw + 1, ty], [tx + 2 * fw + 4, ty], [tx + 3 * fw + 5, ty]];
        colon = [tx + 2 * fw + 2, ty];
      }
    }
    const lit = [];
    digits.forEach((dg, i) => {
      const sl = slots[i];
      if (!sl || dg === null) return;
      glyphPixels(font, dg).forEach(([px, py]) => lit.push([sl[0] + px, sl[1] + py]));
    });
    const showColon = !t.running || t.blink;
    if (showColon && colon) {
      const c1 = font === 'tiny' ? 1 : 2, c2 = font === 'tiny' ? 3 : 4;
      lit.push([colon[0], colon[1] + c1], [colon[0], colon[1] + c2]);
    }
    if (d.pre) d.pre(ctx, x0, y0);
    // Ghost segments (unlit LCD/LED cells)
    if (d.ghost && font === 'seg') {
      ctx.fillStyle = d.ghost;
      digits.forEach((dg, i) => {
        const sl = slots[i];
        if (!sl) return;
        segPixels('abcdefg').forEach(([px, py]) => ctx.fillRect(x0 + sl[0] + px, y0 + sl[1] + py, 1, 1));
      });
    }
    if (d.halo) {
      const clips = d.clip || [[d.x, d.y, d.w, d.h]];
      const inClip = (x, y) => clips.some(([cx, cy, cw, ch]) => x >= cx && y >= cy && x < cx + cw && y < cy + ch);
      const seen = new Set(), litSet = new Set(lit.map(([x, y]) => y * 64 + x));
      ctx.fillStyle = d.halo;
      lit.forEach(([x, y]) => {
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const hx = x + i, hy = y + j, k = hy * 64 + hx;
          if (seen.has(k) || litSet.has(k) || !inClip(hx, hy)) continue;
          seen.add(k);
          ctx.fillRect(x0 + hx, y0 + hy, 1, 1);
        }
      });
    }
    ctx.fillStyle = d.on;
    lit.forEach(([x, y]) => ctx.fillRect(x0 + x, y0 + y, 1, 1));
    if (d.post) d.post(ctx, x0, y0);
  }

  function drawAnalog(ctx, x0, y0, style, entry, t) {
    const d = style.dial;
    const rem = Math.max(0, t.remainingSec || 0);
    const frac = Math.min(1, rem / 3600);
    const lim = frac * Math.PI * 2;
    ctx.fillStyle = t.phase === 'break' ? BREAK : WORK;
    if (frac > 0) {
      for (const [x, y, a] of entry.wedge) {
        if (a > lim) break;
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
    entry.ticks.forEach(([x, y, main]) => {
      ctx.fillStyle = main ? (d.tickMain || '#5a4a3e') : (d.tick || '#b9a68c');
      ctx.fillRect(x0 + x, y0 + y, 1, 1);
    });
    const hand = (ang, len, col) => {
      ctx.fillStyle = col;
      bresenham(d.cx, d.cy, d.cx + Math.sin(ang) * len, d.cy - Math.cos(ang) * len,
        (x, y) => ctx.fillRect(x0 + x, y0 + y, 1, 1));
    };
    hand(((rem % 60) / 60) * Math.PI * 2, d.r - 2, d.handS || '#3d6fa8');
    hand(lim, d.r - 3, d.handM || OUT);
    ctx.fillStyle = '#e8b04a';
    ctx.fillRect(x0 + d.cx, y0 + d.cy, 1, 1);
  }

  function draw(ctx, cx, baseY, styleId, t) {
    const style = byId[styleId] || S[0];
    t = t || {};
    const entry = build(style);
    const x0 = Math.round(cx - Math.floor(style.w / 2)), y0 = Math.round(baseY - style.h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x0 + 2, baseY, style.w - 4, 1);
    ctx.drawImage(entry.canvas, x0, y0);
    if (style.type === 'digital') drawDigital(ctx, x0, y0, style, t);
    else drawAnalog(ctx, x0, y0, style, entry, t);
  }

  const previewCache = {};
  function preview(styleId, scale = 4) {
    const key = styleId + '|' + scale;
    if (previewCache[key]) return previewCache[key];
    const style = byId[styleId] || S[0];
    const cv = document.createElement('canvas');
    cv.width = style.w * scale; cv.height = (style.h + 1) * scale;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(ctx, Math.floor(style.w / 2), style.h, style.id,
      { remainingSec: 1500, totalSec: 1500, phase: 'work', running: false, blink: true, now: new Date() });
    previewCache[key] = cv.toDataURL('image/png');
    return previewCache[key];
  }

  return {
    styles: S.map(s => ({ id: s.id, name: s.name, type: s.type, price: s.price })),
    draw, preview,
    footprint(id) { const s = byId[id] || S[0]; return { w: s.w, h: s.h }; }
  };
})();

const DESK_CLOCK_STYLES = __deskClockApi.styles;
function drawDeskClock(ctx, cx, baseY, styleId, t) { __deskClockApi.draw(ctx, cx, baseY, styleId, t); }
function renderDeskClockPreview(styleId, scale) { return __deskClockApi.preview(styleId, scale); }
function getDeskClockFootprint(styleId) { return __deskClockApi.footprint(styleId); }
