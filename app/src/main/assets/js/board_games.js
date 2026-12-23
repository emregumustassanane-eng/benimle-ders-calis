// =========================================================================
// MASA OYUNLARI — Satranç (chess) and Dama (Turkish draughts) vs AI.
// Loaded right after js/break_games.js; registers itself into BREAK_GAMES and
// BREAK_GAME_STARTERS at load time. Both engines are our own (no libraries):
//   BGChess — 0x88 board, legal move gen, negamax + alpha-beta, iterative
//             deepening on a time budget, quiescence, TT, MVV-LVA, killers,
//             history, null move, piece-square tables.
//   BGDama  — Turkish rules (orthogonal men, flying kings, immediate removal,
//             mandatory maximum capture), negamax + alpha-beta on a time budget.
// Search runs on the main thread (Web Workers are unreliable from
// file:///android_asset); we paint "Düşünüyor…" first and then search for a
// bounded time (max ~1.5 s).
// =========================================================================

// ------------------------------------------------------------------ pieces
// Simple hand-drawn SVG pieces (viewBox 0 0 100 100) so Android never swaps
// in emoji glyphs (e.g. U+265F renders as an emoji pawn).
const BG_PIECE_SVG = {
  1: '<circle cx="50" cy="30" r="13"/><path d="M37 47 Q50 39 63 47 L69 76 H31 Z"/><rect x="22" y="76" width="56" height="12" rx="4"/>',
  2: '<path d="M28 88 H76 C77 64 72 38 57 24 L55 12 L46 21 C35 23 25 35 21 49 C19 56 25 61 30 57 L38 51 C43 53 47 52 51 47 C47 62 33 70 28 88 Z"/><circle class="bgp-e" cx="45" cy="33" r="3.5"/>',
  3: '<circle cx="50" cy="15" r="6"/><path d="M50 22 C33 35 31 53 39 64 H61 C69 53 67 35 50 22 Z"/><rect x="34" y="63" width="32" height="8" rx="3"/><path d="M26 88 L29 77 Q50 70 71 77 L74 88 Z"/><path class="bgp-l" d="M49 36 L57 49"/>',
  4: '<path d="M26 16 H36 V24 H44 V16 H56 V24 H64 V16 H74 V36 L66 43 V68 L72 76 H28 L34 68 V43 L26 36 Z"/><rect x="20" y="76" width="60" height="12" rx="3"/>',
  5: '<path d="M18 30 L30 66 H70 L82 30 L64 50 L60 22 L50 46 L40 22 L36 50 Z"/><circle cx="18" cy="27" r="6"/><circle cx="40" cy="19" r="6"/><circle cx="60" cy="19" r="6"/><circle cx="82" cy="27" r="6"/><rect x="28" y="65" width="44" height="9" rx="3"/><path d="M24 88 L28 76 H72 L76 88 Z"/>',
  6: '<rect x="45" y="4" width="10" height="24" rx="2"/><rect x="37" y="10" width="26" height="9" rx="2"/><path d="M50 30 C40 30 36 38 40 46 C29 36 15 44 19 56 C21 62 27 66 30 68 H70 C73 66 79 62 81 56 C85 44 71 36 60 46 C64 38 60 30 50 30 Z"/><rect x="28" y="66" width="44" height="9" rx="3"/><path d="M24 88 L28 76 H72 L76 88 Z"/>'
};
function bgPieceSvg(type, white, px) {
  const fill = white ? '#F7EEDF' : '#2B1F18', stroke = white ? '#3A2A1E' : '#E9D8C0';
  return `<svg viewBox="0 0 100 100" width="${px}" height="${px}" style="display:block;pointer-events:none;filter:drop-shadow(0 2px 1px rgba(0,0,0,.35))">` +
    `<g fill="${fill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round">${BG_PIECE_SVG[type]
      .replace(/class="bgp-e"/g, `fill="${stroke}" stroke="none"`)
      .replace(/class="bgp-l"/g, `fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"`)}</g></svg>`;
}

// =========================================================================
// CHESS ENGINE
// =========================================================================
const BGChess = (() => {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const N_OFF = [33, 31, 18, 14, -33, -31, -18, -14];
  const K_OFF = [1, -1, 16, -16, 17, 15, -17, -15];
  const B_OFF = [17, 15, -17, -15], R_OFF = [1, -1, 16, -16];
  const VAL = [0, 100, 320, 330, 500, 900, 0];

  // Zobrist keys (two independent 32-bit halves)
  let seed = 0x2545F491;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZP1 = new Int32Array(16 * 128), ZP2 = new Int32Array(16 * 128);
  for (let i = 0; i < ZP1.length; i++) { ZP1[i] = rnd(); ZP2[i] = rnd(); }
  const ZC1 = new Int32Array(16), ZC2 = new Int32Array(16);
  for (let i = 0; i < 16; i++) { ZC1[i] = rnd(); ZC2[i] = rnd(); }
  const ZE1 = new Int32Array(128), ZE2 = new Int32Array(128);
  for (let i = 0; i < 128; i++) { ZE1[i] = rnd(); ZE2[i] = rnd(); }
  const ZS1 = rnd(), ZS2 = rnd();

  const CM = new Int8Array(128).fill(15);
  CM[4] = 12; CM[7] = 14; CM[0] = 13; CM[116] = 3; CM[119] = 11; CM[112] = 7;

  const mFrom = m => m & 127, mTo = m => (m >> 7) & 127, mPromo = m => (m >> 14) & 7, mFlag = m => m >> 17;

  function Pos() {
    this.b = new Int8Array(128);
    this.side = 0; this.castle = 0; this.ep = -1; this.half = 0;
    this.kings = [4, 116]; this.h1 = 0; this.h2 = 0;
    this.stack = []; this.hist1 = []; this.hist2 = [];
  }
  const PP = Pos.prototype;

  PP.rehash = function () {
    let h1 = 0, h2 = 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88) continue; const p = this.b[s]; if (p) { h1 ^= ZP1[p * 128 + s]; h2 ^= ZP2[p * 128 + s]; } }
    h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
    if (this.side) { h1 ^= ZS1; h2 ^= ZS2; }
    this.h1 = h1; this.h2 = h2;
    this.hist1 = [h1]; this.hist2 = [h2]; this.stack = [];
  };

  PP.setFEN = function (fen) {
    const f = fen.trim().split(/\s+/);
    this.b.fill(0);
    const map = { p: P, n: N, b: B, r: R, q: Q, k: K };
    let r = 7, c = 0;
    for (const ch of f[0]) {
      if (ch === '/') { r--; c = 0; continue; }
      if (ch >= '1' && ch <= '8') { c += +ch; continue; }
      const t = map[ch.toLowerCase()], white = ch === ch.toUpperCase();
      const sq = r * 16 + c;
      this.b[sq] = t | (white ? 0 : 8);
      if (t === K) this.kings[white ? 0 : 1] = sq;
      c++;
    }
    this.side = f[1] === 'b' ? 1 : 0;
    this.castle = 0;
    const cs = f[2] || '-';
    if (cs.includes('K')) this.castle |= 1; if (cs.includes('Q')) this.castle |= 2;
    if (cs.includes('k')) this.castle |= 4; if (cs.includes('q')) this.castle |= 8;
    const ep = f[3] || '-';
    this.ep = ep === '-' ? -1 : (ep.charCodeAt(1) - 49) * 16 + (ep.charCodeAt(0) - 97);
    this.half = +(f[4] || 0);
    this.rehash();
    return this;
  };
  PP.setStart = function () { return this.setFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); };

  PP.attacked = function (sq, by) {
    const b = this.b, col = by ? 8 : 0;
    if (by === 0) {
      let s = sq - 15; if (!(s & 0x88) && b[s] === P) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === P) return true;
    } else {
      let s = sq + 15; if (!(s & 0x88) && b[s] === (P | 8)) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === (P | 8)) return true;
    }
    const kn = N | col, kg = K | col, bi = B | col, ro = R | col, qu = Q | col;
    for (let i = 0; i < 8; i++) {
      let s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === kn) return true;
      s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === kg) return true;
    }
    for (let i = 0; i < 4; i++) {
      let d = B_OFF[i], s = sq + d;
      while (!(s & 0x88)) { const q = b[s]; if (q) { if (q === bi || q === qu) return true; break; } s += d; }
      d = R_OFF[i]; s = sq + d;
      while (!(s & 0x88)) { const q = b[s]; if (q) { if (q === ro || q === qu) return true; break; } s += d; }
    }
    return false;
  };
  PP.inCheck = function () { return this.attacked(this.kings[this.side], this.side ^ 1); };

  // Pseudo-legal moves. capsOnly: captures + queen promotions only.
  PP.gen = function (out, capsOnly) {
    const b = this.b, us = this.side, col = us ? 8 : 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p || (p & 8) !== col) continue;
      const t = p & 7;
      if (t === P) {
        const d = us ? -16 : 16, to = sq + d, r = sq >> 4, startR = us ? 6 : 1, promoR = us ? 0 : 7;
        if (!(to & 0x88) && !b[to]) {
          if ((to >> 4) === promoR) {
            out.push(sq | to << 7 | Q << 14);
            if (!capsOnly) { out.push(sq | to << 7 | N << 14); out.push(sq | to << 7 | R << 14); out.push(sq | to << 7 | B << 14); }
          } else if (!capsOnly) {
            out.push(sq | to << 7);
            if (r === startR && !b[to + d]) out.push(sq | (to + d) << 7 | 4 << 17);
          }
        }
        for (let k = 0; k < 2; k++) {
          const c = sq + d + (k ? 1 : -1);
          if (c & 0x88) continue;
          const q = b[c];
          if (q && (q & 8) !== col) {
            if ((c >> 4) === promoR) {
              out.push(sq | c << 7 | Q << 14);
              if (!capsOnly) { out.push(sq | c << 7 | N << 14); out.push(sq | c << 7 | R << 14); out.push(sq | c << 7 | B << 14); }
            } else out.push(sq | c << 7);
          } else if (c === this.ep) out.push(sq | c << 7 | 1 << 17);
        }
      } else if (t === N || t === K) {
        const offs = t === N ? N_OFF : K_OFF;
        for (let i = 0; i < 8; i++) {
          const to = sq + offs[i];
          if (to & 0x88) continue;
          const q = b[to];
          if (!q) { if (!capsOnly) out.push(sq | to << 7); }
          else if ((q & 8) !== col) out.push(sq | to << 7);
        }
        if (t === K && !capsOnly) {
          const them = us ^ 1;
          if (us === 0 && sq === 4) {
            if ((this.castle & 1) && !b[5] && !b[6] && b[7] === R && !this.attacked(4, them) && !this.attacked(5, them)) out.push(4 | 6 << 7 | 2 << 17);
            if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !this.attacked(4, them) && !this.attacked(3, them)) out.push(4 | 2 << 7 | 2 << 17);
          } else if (us === 1 && sq === 116) {
            if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (R | 8) && !this.attacked(116, them) && !this.attacked(117, them)) out.push(116 | 118 << 7 | 2 << 17);
            if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (R | 8) && !this.attacked(116, them) && !this.attacked(115, them)) out.push(116 | 114 << 7 | 2 << 17);
          }
        }
      } else {
        const dirs = t === B ? B_OFF : (t === R ? R_OFF : K_OFF);
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i];
          let to = sq + d;
          while (!(to & 0x88)) {
            const q = b[to];
            if (!q) { if (!capsOnly) out.push(sq | to << 7); }
            else { if ((q & 8) !== col) out.push(sq | to << 7); break; }
            to += d;
          }
        }
      }
    }
    return out;
  };

  PP._xor = function (p, s) { this.h1 ^= ZP1[p * 128 + s]; this.h2 ^= ZP2[p * 128 + s]; };

  // Makes the move; returns false (and undoes it) if it leaves own king in check.
  PP.make = function (m) {
    const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
    const b = this.b, us = this.side, p = b[from];
    let capSq = to;
    if (flag & 1) capSq = us ? to + 16 : to - 16;
    const cap = b[capSq];
    this.stack.push([m, cap, this.castle, this.ep, this.half, this.h1, this.h2]);
    this._xor(p, from);
    if (cap) { this._xor(cap, capSq); b[capSq] = 0; }
    b[from] = 0;
    const np = promo ? (promo | (us ? 8 : 0)) : p;
    b[to] = np; this._xor(np, to);
    if (flag & 2) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; }
      else if (to === 118) { rf = 119; rt = 117; } else { rf = 112; rt = 115; }
      const rk = b[rf]; b[rf] = 0; b[rt] = rk; this._xor(rk, rf); this._xor(rk, rt);
    }
    if ((p & 7) === K) this.kings[us] = to;
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    this.castle &= CM[from] & CM[to];
    this.h1 ^= ZC1[this.castle]; this.h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
    this.ep = -1;
    if (flag & 4) {
      const ep = (from + to) >> 1, ep2 = P | (us ? 0 : 8);
      if ((!((to - 1) & 0x88) && b[to - 1] === ep2) || (!((to + 1) & 0x88) && b[to + 1] === ep2)) {
        this.ep = ep; this.h1 ^= ZE1[ep]; this.h2 ^= ZE2[ep];
      }
    }
    this.half = ((p & 7) === P || cap) ? 0 : this.half + 1;
    this.side ^= 1; this.h1 ^= ZS1; this.h2 ^= ZS2;
    this.hist1.push(this.h1); this.hist2.push(this.h2);
    if (this.attacked(this.kings[us], this.side)) { this.unmake(); return false; }
    return true;
  };

  PP.unmake = function () {
    const u = this.stack.pop();
    const m = u[0], from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
    const b = this.b;
    this.side ^= 1;
    const us = this.side;
    const p = b[to];
    b[from] = promo ? (P | (us ? 8 : 0)) : p;
    b[to] = 0;
    if (flag & 1) b[us ? to + 16 : to - 16] = u[1]; else b[to] = u[1];
    if (flag & 2) {
      let rf, rt;
      if (to === 6) { rf = 7; rt = 5; } else if (to === 2) { rf = 0; rt = 3; }
      else if (to === 118) { rf = 119; rt = 117; } else { rf = 112; rt = 115; }
      b[rf] = b[rt]; b[rt] = 0;
    }
    if ((b[from] & 7) === K) this.kings[us] = from;
    this.castle = u[2]; this.ep = u[3]; this.half = u[4]; this.h1 = u[5]; this.h2 = u[6];
    this.hist1.pop(); this.hist2.pop();
  };

  PP.makeNull = function () {
    this.stack.push([0, 0, this.castle, this.ep, this.half, this.h1, this.h2]);
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
    this.ep = -1; this.half = 0;
    this.side ^= 1; this.h1 ^= ZS1; this.h2 ^= ZS2;
    this.hist1.push(this.h1); this.hist2.push(this.h2);
  };
  PP.unmakeNull = function () {
    const u = this.stack.pop();
    this.side ^= 1;
    this.castle = u[2]; this.ep = u[3]; this.half = u[4]; this.h1 = u[5]; this.h2 = u[6];
    this.hist1.pop(); this.hist2.pop();
  };

  // How many times the current position occurred (since the last irreversible move).
  PP.repCount = function () {
    const n = this.hist1.length - 1;
    let c = 1;
    for (let i = n - 2; i >= 0 && i >= n - this.half; i -= 2) if (this.hist1[i] === this.h1 && this.hist2[i] === this.h2) c++;
    return c;
  };

  PP.legalMoves = function () {
    const ps = this.gen([], false), out = [];
    for (const m of ps) if (this.make(m)) { this.unmake(); out.push(m); }
    return out;
  };

  PP.insufficient = function () {
    let minors = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue;
      const t = this.b[s] & 7;
      if (t === P || t === R || t === Q) return false;
      if (t === N || t === B) minors++;
    }
    return minors <= 1;
  };

  PP.perft = function (d) {
    if (d === 0) return 1;
    const ms = this.gen([], false);
    let n = 0;
    for (const m of ms) if (this.make(m)) { n += d === 1 ? 1 : this.perft(d - 1); this.unmake(); }
    return n;
  };

  // ---------------------------------------------------------- evaluation
  // Piece-square tables (Simplified Evaluation Function), index 0 = a8.
  const PST = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    7: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  const PH = [0, 0, 1, 1, 2, 4, 0];
  const CENTER_D = s => { const r = s >> 4, f = s & 7; return Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4); };

  // Score from the side to move's point of view.
  function evaluate(pos) {
    const b = pos.b;
    let mg = 0, kMid = [0, 0], kEnd = [0, 0], phase = 0, bish = [0, 0], mat = [0, 0];
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p) continue;
      const t = p & 7, black = p >> 3;
      const idx = black ? (s >> 4) * 8 + (s & 7) : (7 - (s >> 4)) * 8 + (s & 7);
      if (t === K) { kMid[black] = PST[6][idx]; kEnd[black] = PST[7][idx]; continue; }
      const v = VAL[t] + PST[t][idx];
      mg += black ? -v : v;
      mat[black] += VAL[t];
      phase += PH[t];
      if (t === B) bish[black]++;
    }
    if (phase > 24) phase = 24;
    let sc = mg;
    sc += ((kMid[0] - kMid[1]) * phase + (kEnd[0] - kEnd[1]) * (24 - phase)) / 24;
    if (bish[0] >= 2) sc += 30;
    if (bish[1] >= 2) sc -= 30;
    // Mop-up: when clearly winning in an endgame, drive the enemy king to the edge.
    if (phase <= 8) {
      const diff = mat[0] - mat[1];
      if (Math.abs(diff) >= 400) {
        const w = diff > 0 ? 0 : 1, l = w ^ 1, wk = pos.kings[w], lk = pos.kings[l];
        const dist = Math.abs((wk >> 4) - (lk >> 4)) + Math.abs((wk & 7) - (lk & 7));
        const bonus = CENTER_D(lk) * 12 + (14 - dist) * 5;
        sc += w === 0 ? bonus : -bonus;
      }
    }
    return (pos.side ? -sc : sc) | 0;
  }

  // ---------------------------------------------------------- search
  const INF = 1000000, MATE = 100000, MATE_TH = MATE - 1000;
  const TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  const ttK = new Int32Array(TT_SIZE), ttM = new Int32Array(TT_SIZE), ttS = new Int32Array(TT_SIZE);
  const ttD = new Int8Array(TT_SIZE), ttF = new Int8Array(TT_SIZE); // flag: 0 none, 1 exact, 2 lower, 3 upper
  const killers = new Int32Array(2 * 128);
  const histT = new Int32Array(16 * 128);
  let nodes = 0, deadline = 0, stopped = false, rootBest = 0, rootScore = 0, useClock = true;

  function scoreMoves(pos, ms, ttm, ply) {
    const b = pos.b, sc = new Array(ms.length);
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (m === ttm) { sc[i] = 1e8; continue; }
      const to = (m >> 7) & 127, flag = m >> 17, promo = (m >> 14) & 7;
      const victim = flag & 1 ? P : (b[to] & 7);
      if (victim) sc[i] = 1e7 + VAL[victim] * 10 - VAL[b[m & 127] & 7] / 10;
      else if (promo) sc[i] = 9e6 + VAL[promo];
      else if (m === killers[ply * 2]) sc[i] = 8e6;
      else if (m === killers[ply * 2 + 1]) sc[i] = 7e6;
      else sc[i] = histT[b[m & 127] * 128 + to];
    }
    return sc;
  }
  function pick(ms, sc, i) {
    let bi = i;
    for (let j = i + 1; j < ms.length; j++) if (sc[j] > sc[bi]) bi = j;
    if (bi !== i) { let t = ms[i]; ms[i] = ms[bi]; ms[bi] = t; t = sc[i]; sc[i] = sc[bi]; sc[bi] = t; }
    return ms[i];
  }
  function tick() {
    if ((++nodes & 2047) === 0 && useClock && Date.now() > deadline) stopped = true;
    return stopped;
  }
  function hasPieces(pos, side) {
    const col = side ? 8 : 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p & 8) === col && (p & 7) > P && (p & 7) < K) return true; }
    return false;
  }

  function qsearch(pos, alpha, beta, ply) {
    if (tick()) return 0;
    const stand = evaluate(pos);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 64) return stand;
    const ms = pos.gen([], true), sc = scoreMoves(pos, ms, 0, ply);
    for (let i = 0; i < ms.length; i++) {
      const m = pick(ms, sc, i);
      const to = (m >> 7) & 127, victim = (m >> 17) & 1 ? P : (pos.b[to] & 7), promo = (m >> 14) & 7;
      if (!promo && stand + VAL[victim] + 200 < alpha) continue; // delta pruning
      if (!pos.make(m)) continue;
      const s = -qsearch(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (stopped) return 0;
      if (s > alpha) { if (s >= beta) return s; alpha = s; }
    }
    return alpha;
  }

  function negamax(pos, depth, alpha, beta, ply, allowNull) {
    if (tick()) return 0;
    const inChk = pos.inCheck();
    if (inChk) depth++;
    if (ply > 0) {
      if (pos.half >= 100 || pos.repCount() > 1) return 0;
      // mate distance pruning
      const ma = -MATE + ply, mb = MATE - ply - 1;
      if (ma > alpha) alpha = ma;
      if (mb < beta) beta = mb;
      if (alpha >= beta) return alpha;
    }
    if (depth <= 0) return qsearch(pos, alpha, beta, ply);
    const alpha0 = alpha;
    const idx = pos.h1 & TT_MASK;
    let ttm = 0;
    if (ttK[idx] === pos.h2 && ttF[idx]) {
      ttm = ttM[idx];
      if (ply > 0 && ttD[idx] >= depth) {
        let s = ttS[idx];
        if (s > MATE_TH) s -= ply; else if (s < -MATE_TH) s += ply;
        const f = ttF[idx];
        if (f === 1 || (f === 2 && s >= beta) || (f === 3 && s <= alpha)) return s;
      }
    }
    if (ply === 0 && rootBest) ttm = rootBest;
    // null move pruning
    if (allowNull && !inChk && ply > 0 && depth >= 3 && beta < MATE_TH && hasPieces(pos, pos.side) && evaluate(pos) >= beta) {
      pos.makeNull();
      const s = -negamax(pos, depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.unmakeNull();
      if (stopped) return 0;
      if (s >= beta) return beta;
    }
    const ms = pos.gen([], false), sc = scoreMoves(pos, ms, ttm, ply);
    let legal = 0, best = -INF, bestM = 0;
    for (let i = 0; i < ms.length; i++) {
      const m = pick(ms, sc, i);
      if (!pos.make(m)) continue;
      legal++;
      let s;
      if (legal === 1) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      else {
        s = -negamax(pos, depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (!stopped && s > alpha && s < beta) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (stopped) return 0;
      if (s > best) {
        best = s; bestM = m;
        if (ply === 0) { rootBest = m; rootScore = s; }
        if (s > alpha) {
          alpha = s;
          if (s >= beta) {
            const quiet = !pos.b[(m >> 7) & 127] && !((m >> 17) & 1) && !((m >> 14) & 7);
            if (quiet) {
              if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
              histT[pos.b[m & 127] * 128 + ((m >> 7) & 127)] += depth * depth;
            }
            break;
          }
        }
      }
    }
    if (!legal) return inChk ? -MATE + ply : 0;
    let st = best;
    if (st > MATE_TH) st += ply; else if (st < -MATE_TH) st -= ply;
    ttK[idx] = pos.h2; ttM[idx] = bestM; ttS[idx] = st; ttD[idx] = Math.min(depth, 127);
    ttF[idx] = best <= alpha0 ? 3 : (best >= beta ? 2 : 1);
    return best;
  }

  function resetHeuristics() {
    killers.fill(0);
    for (let i = 0; i < histT.length; i++) histT[i] >>= 2;
  }

  // Iterative deepening. Returns {move, score, depth, nodes, ms}.
  function searchTime(pos, ms, maxDepth) {
    const t0 = Date.now();
    deadline = t0 + ms; stopped = false; nodes = 0; rootBest = 0; useClock = false;
    resetHeuristics();
    let best = 0, bestScore = 0, done = 0;
    for (let d = 1; d <= (maxDepth || 64); d++) {
      useClock = d > 1; // depth 1 always completes
      negamax(pos, d, -INF, INF, 0, false);
      if (rootBest) { best = rootBest; bestScore = rootScore; }
      if (stopped) break;
      done = d;
      if (Math.abs(bestScore) > MATE_TH) break; // forced mate found
      if (Date.now() - t0 > ms * 0.55) break;   // next depth won't finish
    }
    return { move: best, score: bestScore, depth: done, nodes, ms: Date.now() - t0 };
  }

  // Scores every root move with a fixed-depth search (used for Kolay and for
  // opening variety).
  function scoreRoot(pos, depth) {
    useClock = false; stopped = false;
    resetHeuristics();
    const out = [];
    for (const m of pos.legalMoves()) {
      pos.make(m);
      const s = -negamax(pos, depth - 1, -INF, INF, 1, false);
      pos.unmake();
      out.push({ m, s });
    }
    return out;
  }

  // budget (ms): optional cap from the chess clock.
  function think(pos, diff, budget) {
    if (diff === 'easy') {
      const list = scoreRoot(pos, Math.random() < 0.5 ? 1 : 2);
      let best = null;
      for (const e of list) {
        const v = e.s + (Math.abs(e.s) > MATE_TH ? 0 : Math.random() * 180);
        if (!best || v > best.v) best = { m: e.m, v };
      }
      return best ? best.m : 0;
    }
    const ms = budget != null ? budget : (diff === 'hard' ? 1500 : 600);
    if (pos.stack.length < 6 && pos.hist1.length < 8 && ms >= 300) {
      // Opening variety: pick among near-best moves of a shallow search.
      const list = scoreRoot(pos, 3);
      const top = Math.max(...list.map(e => e.s));
      const ok = list.filter(e => e.s >= top - 18);
      return ok[Math.floor(Math.random() * ok.length)].m;
    }
    return searchTime(pos, ms).move;
  }

  const SQN = sq => 'abcdefgh'[sq & 7] + ((sq >> 4) + 1);
  const uciOf = m => SQN(m & 127) + SQN((m >> 7) & 127) + (((m >> 14) & 7) ? '  nbrq'[(m >> 14) & 7] : '');
  function fromUci(pos, u) {
    for (const m of pos.legalMoves()) if (uciOf(m) === u) return m;
    return 0;
  }

  return { uciOf, fromUci, Pos, P, N, B, R, Q, K, mFrom, mTo, mPromo, mFlag, evaluate, searchTime, think, MATE, MATE_TH };
})();

function bgChessSqName(sq) { return 'abcdefgh'[sq & 7] + ((sq >> 4) + 1); }

// =========================================================================
// SATRANÇ UI
// =========================================================================
const BG_CHESS_TCS = [
  { id: 'none', label: 'Süresiz' },
  { id: '1', label: '1 dk', base: 60, inc: 0 },
  { id: '3', label: '3 dk', base: 180, inc: 0 },
  { id: '3+2', label: '3+2', base: 180, inc: 2 },
  { id: '5', label: '5 dk', base: 300, inc: 0 },
  { id: '10', label: '10 dk', base: 600, inc: 0 },
  { id: '15+10', label: '15+10', base: 900, inc: 10 }
];

function bgClockFmt(ms) {
  if (ms <= 0) return '0:00';
  if (ms < 10000) return (Math.floor(ms / 100) / 10).toFixed(1);
  const s = Math.ceil(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// opts.daily: Günlük Satranç Bulmacası (one fixed puzzle per day, no game mode).
function startChessGame(area, opts) {
  opts = opts || {};
  const daily = !!opts.daily;
  const ui = bgFrame(area);
  const C = BGChess;
  const hasPuzzles = typeof CHESS_PUZZLES !== 'undefined' && CHESS_PUZZLES.length > 0;
  let diff = bgLoad('bg_chess_diff_v1', 'normal');
  let humanSide = bgLoad('bg_chess_side_v1', 0);
  let tcId = bgLoad('bg_chess_tc_v1', 'none');
  if (!BG_CHESS_TCS.some(t => t.id === tcId)) tcId = 'none';
  let mode = daily ? 'puzzle' : 'game';
  // 'home': Oyun mu Bulmaca mı • 'setup': oyun ayarları • 'play': tahta
  let screen = daily ? 'play' : (hasPuzzles ? 'home' : 'setup');
  const score = bgLoad('bg_chess_score_v1', { w: 0, l: 0, d: 0 });
  const pz = bgLoad('bg_chess_puzzle_v1', { rating: 1000, streak: 0, best: 0, solved: 0, seen: [] });
  let pos, legal = [], sel = -1, last = null, over = false, thinking = false, promoAsk = null, status = '', token = 0;
  let clock = null; // { ms:[white,black], inc, last, running, paused }
  let puz = null;   // { p, step, side, failed, hinted, hint, done, rated, reported }

  const meSide = () => mode === 'puzzle' && puz ? puz.side : humanSide;
  const tcOf = id => BG_CHESS_TCS.find(t => t.id === id) || BG_CHESS_TCS[0];

  // ------------------------------------------------------------ clock
  function accrue() {
    if (!clock) return;
    const now = performance.now();
    if (clock.running && !clock.paused && !over) clock.ms[pos.side] -= now - clock.last;
    clock.last = now;
  }
  function sideHasMatingMaterial(s) {
    let minors = 0;
    for (let q = 0; q < 128; q++) {
      if (q & 0x88) continue;
      const p = pos.b[q];
      if (!p || (p >> 3) !== s) continue;
      const t = p & 7;
      if (t === C.P || t === C.R || t === C.Q) return true;
      if (t === C.N || t === C.B) minors++;
    }
    return minors >= 2;
  }
  function flag(s) {
    clock.ms[s] = 0; clock.running = false;
    token++; thinking = false;
    const other = s ^ 1;
    if (!sideHasMatingMaterial(other)) finish('d', 'Süre bitti ama rakipte mat edecek taş yok.');
    else finish(s === humanSide ? 'l' : 'w', s === humanSide ? 'Süren bitti!' : 'Yapay zekanın süresi bitti!');
    render();
  }
  function paintClocks() {
    if (!clock) return;
    ui.board.querySelectorAll('[data-clock]').forEach(el => {
      const s = +el.dataset.clock, ms = clock.ms[s];
      const active = clock.running && !over && pos.side === s;
      el.querySelector('b').textContent = bgClockFmt(ms);
      el.style.background = active ? (ms < 10000 ? '#B91C1C' : '#D97706') : '#2A2420';
      el.style.color = active ? '#fff' : '#E4D7C0';
    });
  }
  bgEvery(() => {
    if (!clock || !clock.running || over || mode !== 'game') return;
    accrue();
    if (clock.ms[pos.side] <= 0) { flag(pos.side); return; }
    paintClocks();
  }, 100);
  bgOn(document, 'visibilitychange', () => {
    if (!clock) return;
    accrue();
    clock.paused = document.hidden;
    clock.last = performance.now();
  });

  // ------------------------------------------------------------ game mode
  function newGame() {
    token++;
    mode = 'game'; screen = 'play';
    pos = new C.Pos().setStart();
    puz = null;
    sel = -1; last = null; over = false; thinking = false; promoAsk = null; status = '';
    const tc = tcOf(tcId);
    clock = tc.base ? { ms: [tc.base * 1000, tc.base * 1000], inc: tc.inc * 1000, last: performance.now(), running: false, paused: document.hidden } : null;
    const bn = ui.board.querySelector('.bg-banner'); if (bn) bn.remove();
    legal = pos.legalMoves();
    render();
    if (pos.side !== humanSide) queueAI();
  }

  function aiBudget() {
    const base = diff === 'hard' ? 1500 : 600;
    if (!clock) return diff === 'easy' ? null : base;
    const rem = clock.ms[humanSide ^ 1];
    let b = Math.min(base, rem / 30 + clock.inc * 0.8);
    b = Math.min(b, Math.max(20, rem - 500) * 0.5);
    return Math.max(20, Math.round(b));
  }

  function queueAI() {
    thinking = true;
    render();
    const my = token;
    // Give the WebView a frame to paint "Düşünüyor…" before the (blocking) search.
    bgLater(() => {
      if (my !== token || over) return;
      const m = C.think(pos, diff, aiBudget());
      if (my !== token) return;
      thinking = false;
      if (m) applyMove(m);
      else render();
    }, 60);
  }

  function applyMove(m) {
    if (mode === 'puzzle') { puzzleMove(m); return; }
    const mover = pos.side;
    if (clock) { accrue(); if (clock.ms[mover] <= 0) { flag(mover); return; } }
    const cap = pos.b[C.mTo(m)] || (C.mFlag(m) & 1);
    if (!pos.make(m)) return;
    if (clock) { if (clock.running) clock.ms[mover] += clock.inc; clock.running = true; clock.last = performance.now(); }
    last = { from: C.mFrom(m), to: C.mTo(m) };
    sel = -1; promoAsk = null;
    legal = pos.legalMoves();
    bgBeep(pos.inCheck() ? 880 : (cap ? 330 : 520), 0.07, 'triangle', 0.05);
    checkEnd();
    render();
    if (!over && pos.side !== humanSide) queueAI();
  }

  function checkEnd() {
    if (!legal.length) {
      if (pos.inCheck()) finish(pos.side === humanSide ? 'l' : 'w', 'Şah mat!');
      else finish('d', 'Pat — hamle yok.');
    } else if (pos.half >= 100) finish('d', '50 hamle kuralı.');
    else if (pos.repCount() >= 3) finish('d', 'Üç kez aynı konum.');
    else if (pos.insufficient()) finish('d', 'Mat için yeterli taş yok.');
  }

  function finish(res, reason) {
    over = true; thinking = false;
    if (clock) clock.running = false;
    if (res === 'w') { score.w++; bgBeep(780, 0.2); bgReport('win', 'chess', { diff, tc: tcId }); }
    else if (res === 'l') { score.l++; bgBeep(200, 0.3, 'sawtooth', 0.05); bgReport('lose', 'chess'); }
    else { score.d++; bgReport('lose', 'chess', { draw: true }); }
    bgSave('bg_chess_score_v1', score);
    status = reason;
    const title = res === 'w' ? '🎉 Kazandın!' : (res === 'l' ? '🤖 Yapay zeka kazandı' : '🤝 Berabere');
    { const bt = token; bgLater(() => bt === token && bgBanner(ui.board, title, `${reason}<br>Sen ${score.w} – ${score.l} AI • ${score.d} beraberlik`, '▶ Yeni Oyun', newGame), 600); }
  }

  function undo() {
    if (mode !== 'game' || thinking || over || promoAsk) return;
    if (clock) { bgToast(area, 'Süreli oyunda geri alma yok'); return; }
    let n = pos.side === humanSide ? 2 : 1;
    if (pos.stack.length < n) { bgToast(area, 'Geri alınacak hamle yok'); return; }
    while (n-- > 0) pos.unmake();
    const top = pos.stack[pos.stack.length - 1];
    last = top ? { from: C.mFrom(top[0]), to: C.mTo(top[0]) } : null;
    sel = -1; legal = pos.legalMoves();
    bgBeep(300, 0.06, 'triangle', 0.04);
    render();
  }

  // ------------------------------------------------------------ puzzle mode
  function bgDayKey() { return typeof bgTodayNum === 'function' ? bgTodayNum() : Math.floor(Date.now() / 86400000); }

  function pickPuzzle() {
    const seen = new Set(pz.seen);
    for (const w of [150, 300, 600, 5000]) {
      const pool = CHESS_PUZZLES.filter(p => !seen.has(p.id) && Math.abs(p.rating - pz.rating) <= w);
      if (pool.length >= 3 || w === 5000) {
        const list = pool.length ? pool : CHESS_PUZZLES;
        return list[Math.floor(Math.random() * list.length)];
      }
    }
    return CHESS_PUZZLES[0];
  }

  function playUci(u) {
    const m = C.fromUci(pos, u);
    if (!m) return false;
    const cap = pos.b[C.mTo(m)];
    pos.make(m);
    last = { from: C.mFrom(m), to: C.mTo(m) };
    bgBeep(cap ? 330 : 470, 0.07, 'triangle', 0.05);
    return true;
  }

  function loadPuzzle(p, solvedAlready) {
    token++;
    mode = 'puzzle'; screen = 'play'; clock = null;
    pos = new C.Pos().setFEN(p.fen);
    puz = { p, step: 0, side: pos.side ^ 1, failed: false, hinted: false, hint: -1, done: false, rated: false, reported: false };
    sel = -1; last = null; over = false; thinking = false; promoAsk = null; status = ''; legal = [];
    const bn = ui.board.querySelector('.bg-banner'); if (bn) bn.remove();
    if (solvedAlready) {
      for (const u of p.moves) playUci(u);
      puz.step = p.moves.length; puz.done = true;
      render();
      const st = bgDailyPuzzleState();
      bgBanner(ui.board, '✅ Bugünün bulmacası çözüldü', `🔥 ${st.streak} gün seri • Yarın yeni bulmaca!`, null, null);
      return;
    }
    render();
    const my = token;
    bgLater(() => {
      if (my !== token) return;
      playUci(p.moves[0]);
      puz.step = 1;
      legal = pos.legalMoves();
      render();
    }, 650);
  }

  function rateFail() {
    if (daily || puz.rated) return;
    puz.rated = true;
    const E = 1 / (1 + Math.pow(10, (puz.p.rating - pz.rating) / 400));
    pz.rating = Math.max(400, Math.round(pz.rating - 24 * E));
    pz.streak = 0;
    bgSave('bg_chess_puzzle_v1', pz);
  }

  function puzzleMove(m) {
    if (!puz || puz.done) return;
    const moves = puz.p.moves, exp = moves[puz.step], u = C.uciOf(m);
    let ok = u === exp;
    if (!ok && puz.step === moves.length - 1 && pos.make(m)) {
      ok = pos.inCheck() && pos.legalMoves().length === 0; // any mate on the final move counts
      pos.unmake();
    }
    sel = -1; promoAsk = null;
    if (!ok) {
      puz.failed = true; rateFail();
      bgBeep(200, 0.18, 'sawtooth', 0.04);
      bgToast(area, '❌ Yanlış, tekrar dene');
      status = '❌ Yanlış, tekrar dene';
      render();
      return;
    }
    status = '';
    playUci(u);
    puz.step++; puz.hint = -1;
    if (puz.step >= moves.length) { puzzleDone(); return; }
    legal = [];
    render();
    const my = token;
    bgLater(() => {
      if (my !== token) return;
      playUci(moves[puz.step]);
      puz.step++;
      legal = pos.legalMoves();
      bgToast(area, '✅ Doğru! Devam et');
      render();
    }, 450);
  }

  function puzzleDone() {
    puz.done = true; legal = [];
    const clean = !puz.failed && !puz.hinted;
    let sub = '';
    if (daily) {
      const st = bgDailyPuzzleState(), today = bgDayKey();
      if (st.day !== today) {
        st.streak = st.lastSolved === today - 1 ? st.streak + 1 : 1;
        st.day = today; st.lastSolved = today; st.clean = clean;
        bgSave('bg_daily_puzzle_v1', st);
      }
      sub = `🔥 ${st.streak} gün seri • Yarın yeni bulmaca!`;
    } else {
      let delta = 0;
      if (!puz.rated) {
        puz.rated = true;
        const E = 1 / (1 + Math.pow(10, (puz.p.rating - pz.rating) / 400));
        if (clean) { delta = Math.round(24 * (1 - E)); pz.rating += delta; pz.streak++; pz.best = Math.max(pz.best, pz.streak); }
        else pz.streak = 0;
      }
      pz.solved++;
      pz.seen = pz.seen.concat(puz.p.id).slice(-60);
      bgSave('bg_chess_puzzle_v1', pz);
      sub = (clean ? `Puanın ${pz.rating} (+${delta}) • 🔥 ${pz.streak}` : `Puanın ${pz.rating} • Bir dahakine ilk denemede!`);
    }
    if (!puz.reported) { puz.reported = true; bgReport(clean ? 'win' : 'lose', daily ? 'daily_puzzle' : 'chess', { puzzle: true, rating: puz.p.rating }); }
    bgBeep(clean ? 880 : 620, 0.15);
    render();
    { const bt = token; bgLater(() => bt === token && bgBanner(ui.board, clean ? '🎉 Doğru çözdün!' : '✅ Bulmaca çözüldü', sub,
      daily ? null : '▶ Sonraki bulmaca', daily ? null : () => loadPuzzle(pickPuzzle())), 450); }
  }

  function nextPuzzle() {
    if (puz && !puz.done && puz.step > 1) {
      rateFail();
      if (!puz.reported) { puz.reported = true; bgReport('lose', 'chess', { puzzle: true }); }
    }
    loadPuzzle(pickPuzzle());
  }

  function hint() {
    if (!puz || puz.done || !legal.length) return;
    const m = C.fromUci(pos, puz.p.moves[puz.step]);
    if (!m) return;
    puz.hint = C.mFrom(m); puz.hinted = true;
    if (!daily) { pz.streak = 0; bgSave('bg_chess_puzzle_v1', pz); }
    render();
  }

  function goMenu(s) {
    token++; thinking = false; clock = null; promoAsk = null;
    screen = s;
    bgSetHelp(null);
    render();
  }

  function renderMenu() {
    ui.info.innerHTML = ''; ui.ctrl.innerHTML = '';
    if (screen === 'home') {
      const card = (go, piece, title, sub) => `<button type="button" data-go="${go}" class="w-full flex items-center gap-4 p-4 rounded-2xl bg-warm-900 border border-warm-700 active:scale-[0.98] transition text-left">
        <span class="w-16 h-16 shrink-0 rounded-xl flex items-center justify-center" style="background:#A8714A">${bgPieceSvg(piece, true, 50)}</span>
        <span class="min-w-0"><span class="block text-lg font-extrabold text-white">${title}</span><span class="block text-xs text-warm-300">${sub}</span></span></button>`;
      ui.board.innerHTML = `<div class="w-full max-w-sm flex flex-col gap-3 p-3">
        ${card('setup', 6, 'Oyun', 'Yapay zekaya karşı oyna')}${card('puzzle', 2, 'Bulmaca', 'En iyi hamleyi bul')}</div>`;
      ui.board.querySelector('[data-go="setup"]').onclick = () => goMenu('setup');
      ui.board.querySelector('[data-go="puzzle"]').onclick = () => {
        const go = () => loadPuzzle(pickPuzzle());
        bgSetHelp('chess_puzzle');
        if (!(typeof gameHelpFirstRun === 'function' && gameHelpFirstRun('chess_puzzle', go))) go();
      };
      return;
    }
    const opt = (attr, k, label, on) => `<button type="button" data-${attr}="${k}" class="h-11 rounded-xl text-[13px] font-extrabold flex items-center justify-center gap-1 border ${on ? 'bg-terracotta-600 border-terracotta-400 text-white' : 'bg-warm-900 border-warm-700 text-warm-200'}">${label}</button>`;
    const h = t => `<div class="text-xs font-bold text-warm-300 mb-1.5">${t}</div>`;
    ui.board.innerHTML = `<div class="w-full max-w-sm flex flex-col gap-4 p-3">
      <div>${h('Zorluk')}<div class="grid grid-cols-3 gap-2">${opt('diff', 'easy', 'Kolay', diff === 'easy')}${opt('diff', 'normal', 'Orta', diff === 'normal')}${opt('diff', 'hard', 'Zor', diff === 'hard')}</div></div>
      <div>${h('Taşın')}<div class="grid grid-cols-2 gap-2">${opt('side', 0, bgPieceSvg(6, true, 20) + 'Beyaz', humanSide === 0)}${opt('side', 1, bgPieceSvg(6, false, 20) + 'Siyah', humanSide === 1)}</div></div>
      <div>${h('Süre')}<div class="grid grid-cols-4 gap-2">${BG_CHESS_TCS.map(t => opt('tc', t.id, t.label, tcId === t.id)).join('')}</div></div>
      <button type="button" data-act="start" class="h-12 rounded-xl text-base font-extrabold bg-sage-600 text-white">▶ Başla</button>
      ${hasPuzzles ? '<button type="button" data-act="home" class="text-xs font-bold text-warm-400 py-1">◀ Geri</button>' : ''}</div>`;
    ui.board.querySelectorAll('[data-diff]').forEach(b => { b.onclick = () => { diff = b.dataset.diff; bgSave('bg_chess_diff_v1', diff); render(); }; });
    ui.board.querySelectorAll('[data-side]').forEach(b => { b.onclick = () => { humanSide = +b.dataset.side; bgSave('bg_chess_side_v1', humanSide); render(); }; });
    ui.board.querySelectorAll('[data-tc]').forEach(b => { b.onclick = () => { tcId = b.dataset.tc; bgSave('bg_chess_tc_v1', tcId); render(); }; });
    ui.board.querySelector('[data-act="start"]').onclick = newGame;
    const back = ui.board.querySelector('[data-act="home"]'); if (back) back.onclick = () => goMenu('home');
  }

  // ------------------------------------------------------------ input
  function tap(sq) {
    if (over || thinking) return;
    if (mode === 'puzzle' ? (!puz || puz.done || !legal.length || pos.side !== puz.side) : pos.side !== humanSide) return;
    if (promoAsk) { promoAsk = null; render(); return; }
    if (sel >= 0) {
      const ms = legal.filter(m => C.mFrom(m) === sel && C.mTo(m) === sq);
      if (ms.length > 1) { promoAsk = ms; render(); return; }
      if (ms.length === 1) { applyMove(ms[0]); return; }
    }
    const p = pos.b[sq];
    if (p && (p >> 3) === meSide() && sq !== sel) {
      sel = legal.some(m => C.mFrom(m) === sq) ? sq : -1;
      if (sel < 0) bgToast(area, pos.inCheck() ? 'Şah! Önce şahını kurtar' : 'Bu taş hareket edemiyor');
    } else sel = -1;
    render();
  }

  // ------------------------------------------------------------ render
  function clockBar(s) {
    const mine = s === humanSide;
    return `<div data-clock="${s}" class="w-full flex items-center justify-between px-3 rounded-lg border border-warm-700" style="height:28px;background:#2A2420;color:#E4D7C0">
      <span class="text-[11px] font-extrabold flex items-center gap-1">${bgPieceSvg(6, s === 0, 16)}${mine ? 'Sen' : '🤖 Yapay zeka'}</span>
      <b class="font-mono-timer text-sm">${bgClockFmt(clock.ms[s])}</b></div>`;
  }

  function render() {
    if (screen !== 'play') { renderMenu(); return; }
    const view = meSide();
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const extraH = mode === 'game' ? (clock ? 68 : 0) : 44;
    const cs = Math.max(20, Math.floor(Math.min(bw - 4, bh - 4 - extraH, 560) / 8)), size = cs * 8;
    const chk = pos.inCheck();
    const ksq = chk ? pos.kings[pos.side] : -1;
    const targets = new Map();
    if (sel >= 0) legal.forEach(m => { if (C.mFrom(m) === sel) targets.set(C.mTo(m), !!(pos.b[C.mTo(m)] || (C.mFlag(m) & 1))); });
    const hintSq = mode === 'puzzle' && puz ? puz.hint : -1;
    let cells = '';
    for (let vr = 0; vr < 8; vr++) for (let vc = 0; vc < 8; vc++) {
      const rank = view === 0 ? 7 - vr : vr, file = view === 0 ? vc : 7 - vc, sq = rank * 16 + file;
      const light = (rank + file) % 2 === 1;
      const bg = light ? '#E8CFA5' : '#A8714A';
      let ov = '';
      if (last && (sq === last.from || sq === last.to)) ov += `<div style="position:absolute;inset:0;background:rgba(250,204,21,.42)"></div>`;
      if (sq === sel) ov += `<div style="position:absolute;inset:0;background:rgba(101,122,86,.75)"></div>`;
      if (sq === hintSq) ov += `<div style="position:absolute;inset:0;box-shadow:inset 0 0 0 ${Math.max(3, Math.round(cs * 0.09))}px #FBBF24;background:rgba(251,191,36,.25)"></div>`;
      if (sq === ksq) ov += `<div style="position:absolute;inset:0;background:radial-gradient(circle,rgba(239,68,68,.95) 0%,rgba(239,68,68,.55) 45%,rgba(239,68,68,0) 75%)"></div>`;
      const p = pos.b[sq];
      const piece = p ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${bgPieceSvg(p & 7, !(p & 8), Math.round(cs * 0.86))}</div>` : '';
      let dot = '';
      if (targets.has(sq)) {
        dot = targets.get(sq)
          ? `<div style="position:absolute;inset:3%;border-radius:50%;border:${Math.max(3, Math.round(cs * 0.08))}px solid rgba(40,30,20,.45)"></div>`
          : `<div style="position:absolute;left:50%;top:50%;width:${Math.round(cs * 0.3)}px;height:${Math.round(cs * 0.3)}px;transform:translate(-50%,-50%);border-radius:50%;background:rgba(40,30,20,.42)"></div>`;
      }
      const fs = Math.max(8, Math.round(cs * 0.2)), cc = light ? '#A8714A' : '#E8CFA5';
      const coord = (vc === 0 ? `<span style="position:absolute;left:2px;top:1px;font-size:${fs}px;font-weight:800;color:${cc}">${rank + 1}</span>` : '') +
        (vr === 7 ? `<span style="position:absolute;right:2px;bottom:0;font-size:${fs}px;font-weight:800;color:${cc}">${'abcdefgh'[file]}</span>` : '');
      cells += `<div data-sq="${sq}" style="position:relative;width:${cs}px;height:${cs}px;background:${bg}">${ov}${coord}${piece}${dot}</div>`;
    }
    let promo = '';
    if (promoAsk) {
      const white = view === 0;
      promo = `<div class="absolute inset-0 z-10 flex items-center justify-center" style="background:rgba(28,23,18,.55)">
        <div class="rounded-2xl bg-warm-900 border-2 border-terracotta-500 p-3 shadow-2xl text-center">
          <div class="text-xs font-extrabold text-amber-300 mb-2">Piyon neye dönüşsün?</div>
          <div class="flex gap-2">${[C.Q, C.R, C.B, C.N].map(t => `<button type="button" data-promo="${t}" class="rounded-xl bg-warm-800 border border-warm-700 active:bg-warm-700 p-1">${bgPieceSvg(t, white, Math.round(Math.min(cs * 1.1, 64)))}</button>`).join('')}</div>
        </div></div>`;
    }
    const boardHtml = `<div style="position:relative;width:${size + 4}px;height:${size + 4}px;padding:2px;border-radius:10px;background:#5C4C36;box-shadow:0 10px 30px rgba(0,0,0,.45)">
      <div data-r="grid" style="display:grid;grid-template-columns:repeat(8,${cs}px);border-radius:8px;overflow:hidden">${cells}</div>${promo}</div>`;
    let top = '', bottom = '';
    if (mode === 'game' && clock) { top = clockBar(humanSide ^ 1); bottom = clockBar(humanSide); }
    if (mode === 'puzzle' && puz) {
      const toMove = puz.side === 0 ? 'Beyaz' : 'Siyah';
      top = `<div class="w-full flex items-center justify-between text-[11px] font-bold text-warm-300" style="height:20px">
        <span>${daily ? '📅 Günün bulmacası' : '🧩 Bulmaca'} • ★ ${puz.p.rating}</span><span class="text-warm-50">${bgPieceSvg(6, puz.side === 0, 14).replace('display:block', 'display:inline-block;vertical-align:-2px')} ${toMove} oynar</span></div>`;
      bottom = `<div class="w-full text-center text-[10px] text-warm-500" style="height:16px">Bulmacalar: lichess.org (CC0)</div>`;
    }
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div class="flex flex-col items-center gap-1.5" style="width:${size + 4}px">${top}${boardHtml}${bottom}</div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelector('[data-r="grid"]').onclick = e => {
      const c = e.target.closest('[data-sq]');
      if (c) tap(+c.dataset.sq);
    };
    ui.board.querySelectorAll('[data-promo]').forEach(b => {
      b.onclick = e => { e.stopPropagation(); const t = +b.dataset.promo; const m = promoAsk.find(x => C.mPromo(x) === t); promoAsk = null; applyMove(m); };
    });
    paintClocks();

    // info row
    let st;
    if (mode === 'puzzle') {
      if (!puz) st = '';
      else if (puz.done) st = '✅ Çözüldü';
      else if (status) st = status;
      else st = legal.length ? 'En iyi hamleyi bul' : '…';
      const ds = daily ? bgDailyPuzzleState() : null;
      ui.info.innerHTML = (daily ? bgPill('🔥 Seri', ds.streak + ' gün') : bgPill('🧩 Puan', pz.rating) + bgPill('🔥', pz.streak)) +
        `<span class="text-warm-300 whitespace-nowrap">${st}</span>`;
    } else {
      if (over) st = status;
      else if (thinking) st = '🤔 Düşünüyor…';
      else st = (chk ? '⚠️ Şah! ' : '') + 'Sıra sende';
      ui.info.innerHTML = bgPill('Sen', score.w) + bgPill('AI', score.l) + bgPill('🤝', score.d) +
        `<span class="text-warm-300 whitespace-nowrap">${st}</span>`;
    }

    // controls
    const MENU_BTN = '<button type="button" data-act="menu" class="h-10 rounded-xl text-[13px] font-extrabold bg-warm-800 text-warm-100">☰ Menü</button>';
    if (mode === 'puzzle') {
      ui.ctrl.innerHTML = `
        <div class="grid ${daily ? 'grid-cols-1' : 'grid-cols-3'} gap-2">
          ${daily ? '' : MENU_BTN}
          <button type="button" data-act="hint" class="h-10 rounded-xl text-[13px] font-extrabold bg-amber-600 text-white ${!puz || puz.done ? 'opacity-50' : ''}">💡 İpucu</button>
          ${daily ? '' : '<button type="button" data-act="next" class="h-10 rounded-xl text-[13px] font-extrabold bg-terracotta-600 text-white">⏭ Sonraki</button>'}
        </div>`;
      ui.ctrl.querySelector('[data-act="hint"]').onclick = hint;
      const nx = ui.ctrl.querySelector('[data-act="next"]'); if (nx) nx.onclick = nextPuzzle;
    } else {
      ui.ctrl.innerHTML = `
        <div class="grid grid-cols-3 gap-2">
          ${MENU_BTN}
          <button type="button" data-act="undo" class="h-10 rounded-xl text-[13px] font-extrabold bg-warm-800 text-warm-100 ${thinking || over || clock ? 'opacity-50' : ''}">↶ Geri al</button>
          <button type="button" data-act="new" class="h-10 rounded-xl text-[13px] font-extrabold bg-terracotta-600 text-white">Yeni oyun</button>
        </div>`;
      ui.ctrl.querySelector('[data-act="undo"]').onclick = undo;
      ui.ctrl.querySelector('[data-act="new"]').onclick = () => { if (!thinking) newGame(); };
    }
    const mb = ui.ctrl.querySelector('[data-act="menu"]'); if (mb) mb.onclick = () => goMenu(hasPuzzles ? 'home' : 'setup');
  }

  if (daily) {
    const p = bgDailyPuzzle(), st = bgDailyPuzzleState();
    loadPuzzle(p, st.day === bgDayKey());
  } else render();

  return {
    resize: render,
    _debug: () => ({ pos, legal, get thinking() { return thinking; }, get over() { return over; }, get clock() { return clock; }, get puz() { return puz; }, get mode() { return mode; }, tap, humanSide, applyMove })
  };
}

// =========================================================================
// GÜNLÜK OYUNLAR — ticket-free daily games, unlocked by a focus session
// completed today (js/session_flow.js records studyWithMe_deepFocusDay_v1).
// =========================================================================
const BG_DEEP_FOCUS_KEY = 'studyWithMe_deepFocusDay_v1';

function bgLocalDayISO() {
  if (typeof dayISO === 'function') return dayISO(new Date());
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Fallback; js/session_flow.js defines the canonical deepFocusDoneToday().
function bgDeepFocusDoneToday() {
  if (typeof deepFocusDoneToday === 'function') return deepFocusDoneToday();
  try { return localStorage.getItem(BG_DEEP_FOCUS_KEY) === bgLocalDayISO(); } catch (e) { return false; }
}

function bgDailyUnlocked() {
  return (typeof testerFreePlay === 'function' && testerFreePlay()) || bgDeepFocusDoneToday();
}

function bgDailyPuzzleState() {
  const st = bgLoad('bg_daily_puzzle_v1', { day: null, lastSolved: null, streak: 0, clean: false });
  // A missed day breaks the streak (shown as 0 until today's is solved).
  const today = bgTodayNum();
  if (st.lastSolved != null && st.lastSolved < today - 1) st.streak = 0;
  return st;
}

function bgDailyPuzzle() {
  const pool = CHESS_PUZZLES.filter(p => p.rating >= 900 && p.rating < 1900);
  const list = pool.length ? pool : CHESS_PUZZLES;
  const n = bgTodayNum();
  return list[(((n + 17) * 2654435761) >>> 0) % list.length];
}

function bgDailyStartFocus() {
  try { if (typeof closeBreakGame === 'function') closeBreakGame(); } catch (e) {}
  try { if (typeof openModal === 'function') openModal('none'); } catch (e) {}
  if (typeof quickStartNow === 'function') quickStartNow();
  else if (typeof switchMobileTab === 'function') switchMobileTab('room');
}

function openDailyGame(id) {
  if (!bgDailyUnlocked()) {
    if (typeof appToast === 'function') appToast('🔒 Bugün bir çalışma seansı tamamla');
    return;
  }
  openBreakGame(id);
}

function bgDailyLockScreen(area) {
  area.innerHTML = `<div class="h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center">
    <div class="text-5xl">🔒</div>
    <div class="text-sm font-extrabold text-warm-50">Bugün bir çalışma seansı tamamla</div>
    <p class="text-xs text-warm-300 max-w-xs">Günlük oyunlar biletsizdir; günde bir çalışma seansı bitirince açılır.</p>
    <button type="button" class="px-4 py-2.5 rounded-xl bg-sage-600 text-white text-sm font-extrabold">▶ Seans Başlat</button>
  </div>`;
  area.querySelector('button').onclick = bgDailyStartFocus;
  return null;
}

function startDailyPuzzleGame(area) {
  if (!bgDailyUnlocked()) return bgDailyLockScreen(area);
  return startChessGame(area, { daily: true });
}

function bgDailySectionHtml() {
  const unlocked = bgDailyUnlocked();
  const pst = hasDailyPuzzles() ? bgDailyPuzzleState() : null;
  const today = bgTodayNum();
  const lockRow = `<div class="text-[10px] font-extrabold text-warm-300 leading-snug">🔒 Bugün bir çalışma seansı tamamla</div>
    <span role="button" onclick="event.stopPropagation(); bgDailyStartFocus()" class="mt-0.5 self-start px-2 py-1 rounded-lg bg-sage-600 text-white text-[10px] font-extrabold">▶ Seans Başlat</span>`;
  const card = (id, icon, name, desc, extra, locked, onclick) => `
    <div ${locked ? '' : `onclick="${onclick}"`} role="button" class="text-left p-2.5 rounded-xl bg-warm-900 border ${locked ? 'border-warm-800' : 'border-sage-600/60 hover:border-sage-400 cursor-pointer active:scale-[0.98]'} transition flex flex-col gap-1 min-w-0" data-daily="${id}">
      <div class="flex items-center justify-between gap-1">
        <span class="text-2xl leading-none ${locked ? 'opacity-50' : ''}">${icon}</span>
        <span class="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-sage-950 text-sage-300 shrink-0">Biletsiz</span>
      </div>
      <div class="text-xs font-extrabold text-warm-50 truncate">${name}</div>
      ${locked ? lockRow : extra}
    </div>`;
  const wordle = BREAK_GAMES.find(g => g.id === 'wordle');
  let html = `<div class="mb-3">
    <div class="flex items-center justify-between mb-1.5"><h3 class="text-xs font-extrabold text-warm-100">📅 Günlük Oyunlar</h3>
      <span class="text-[10px] font-bold ${unlocked ? 'text-sage-300' : 'text-warm-500'}">${unlocked ? '✓ Bugün çalıştın' : '📚 Çalışma seansıyla açılır'}</span></div>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">`;
  if (wordle) {
    html += `<button type="button" onclick="openBreakGame('wordle')" class="text-left p-2.5 rounded-xl bg-warm-900 border border-sage-600/60 hover:border-sage-400 active:scale-[0.98] transition flex flex-col gap-1 min-w-0">
      <div class="flex items-center justify-between gap-1"><span class="text-2xl leading-none">${wordle.icon}</span>
        <span class="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-warm-800 text-amber-300 shrink-0">${wordle.badge}</span></div>
      <div class="text-xs font-extrabold text-warm-50 truncate">${wordle.name}</div></button>`;
  }
  if (hasWheel()) {
    const w = bgWheelState();
    html += card('wheel', '🎡', 'Harf Çarkı', '',
      `<div class="text-[10px] font-extrabold ${w.done ? 'text-sage-300' : 'text-amber-300'}">${w.done ? '✅ Bugün tamamlandı' : (w.found.length ? `⏳ ${w.found.length} / ${bgWheelPuzzle()[1].length} kelime` : '⭐ Bugünkü bulmaca hazır')}</div>`,
      !unlocked, "openDailyGame('wheel')");
  }
  if (pst) {
    const solved = pst.day === today;
    html += card('daily_puzzle', '🧩', 'Günlük Satranç Bulmacası', `Günün bulmacası • ★ ${bgDailyPuzzle().rating}`,
      `<div class="text-[10px] font-extrabold ${solved ? 'text-sage-300' : 'text-amber-300'}">${solved ? '✅ Çözüldü' : '⏳ Çözülmedi'} • 🔥 ${pst.streak}</div>`,
      !unlocked, "openDailyGame('daily_puzzle')");
  }
  html += '</div></div>';
  return html;
}

function hasDailyPuzzles() { return typeof CHESS_PUZZLES !== 'undefined' && CHESS_PUZZLES.length > 0; }

// =========================================================================
// DAMA ENGINE (Turkish draughts)
// Board: Int8Array(64), index r*8+c, r=0 is White's home row. White = +1
// (moves toward r=7), Black = -1. Man = ±1, King (dama) = ±2.
// =========================================================================
const BGDama = (() => {
  const DR = [1, -1, 0, 0], DC = [0, 0, 1, -1]; // 0 up, 1 down, 2 right, 3 left; opposite = d^1

  function start() {
    const b = new Int8Array(64);
    for (let c = 0; c < 8; c++) { b[8 + c] = 1; b[16 + c] = 1; b[40 + c] = -1; b[48 + c] = -1; }
    return b;
  }

  function capDfs(b, cur, piece, side, lastDir, path, caps, out) {
    const king = piece === 2 || piece === -2;
    const r = cur >> 3, c = cur & 7;
    let found = false;
    for (let d = 0; d < 4; d++) {
      if (!king && d === (side === 1 ? 1 : 0)) continue; // men never go backwards
      if (king && lastDir >= 0 && d === (lastDir ^ 1)) continue; // no 180° turn
      if (!king) {
        const r1 = r + DR[d], c1 = c + DC[d], r2 = r1 + DR[d], c2 = c1 + DC[d];
        if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) continue;
        const cs = r1 * 8 + c1, to = r2 * 8 + c2, v = b[cs];
        if (v * side >= 0 || b[to] !== 0) continue;
        found = true;
        b[cs] = 0; b[cur] = 0; b[to] = piece; path.push(to); caps.push(cs);
        capDfs(b, to, piece, side, d, path, caps, out);
        path.pop(); caps.pop(); b[to] = 0; b[cur] = piece; b[cs] = v;
      } else {
        let rr = r + DR[d], cc = c + DC[d];
        while (rr >= 0 && rr <= 7 && cc >= 0 && cc <= 7 && b[rr * 8 + cc] === 0) { rr += DR[d]; cc += DC[d]; }
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const cs = rr * 8 + cc, v = b[cs];
        if (v * side >= 0) continue;
        let lr = rr + DR[d], lc = cc + DC[d];
        while (lr >= 0 && lr <= 7 && lc >= 0 && lc <= 7 && b[lr * 8 + lc] === 0) {
          const to = lr * 8 + lc;
          found = true;
          b[cs] = 0; b[cur] = 0; b[to] = piece; path.push(to); caps.push(cs);
          capDfs(b, to, piece, side, d, path, caps, out);
          path.pop(); caps.pop(); b[to] = 0; b[cur] = piece; b[cs] = v;
          lr += DR[d]; lc += DC[d];
        }
      }
    }
    if (!found && caps.length) out.push({ from: path[0], to: cur, path: path.slice(1), caps: caps.slice(), n: caps.length });
  }

  // All legal moves for `side` (mandatory maximum capture applied).
  function gen(b, side) {
    const caps = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p * side <= 0) continue;
      capDfs(b, sq, p, side, -1, [sq], [], caps);
    }
    if (caps.length) {
      let mx = 0;
      for (const m of caps) if (m.n > mx) mx = m.n;
      return caps.filter(m => m.n === mx);
    }
    const out = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p * side <= 0) continue;
      const r = sq >> 3, c = sq & 7;
      if (p === 1 || p === -1) {
        for (let d = 0; d < 4; d++) {
          if (d === (side === 1 ? 1 : 0)) continue;
          const rr = r + DR[d], cc = c + DC[d];
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7 || b[rr * 8 + cc] !== 0) continue;
          out.push({ from: sq, to: rr * 8 + cc, path: [rr * 8 + cc], caps: [], n: 0 });
        }
      } else {
        for (let d = 0; d < 4; d++) {
          let rr = r + DR[d], cc = c + DC[d];
          while (rr >= 0 && rr <= 7 && cc >= 0 && cc <= 7 && b[rr * 8 + cc] === 0) {
            out.push({ from: sq, to: rr * 8 + cc, path: [rr * 8 + cc], caps: [], n: 0 });
            rr += DR[d]; cc += DC[d];
          }
        }
      }
    }
    return out;
  }

  // Men promote when the move ends on the far row.
  function apply(b, m) {
    const nb = b.slice(), p = nb[m.from];
    nb[m.from] = 0;
    for (const s of m.caps) nb[s] = 0;
    let np = p;
    if (p === 1 && (m.to >> 3) === 7) np = 2;
    else if (p === -1 && (m.to >> 3) === 0) np = -2;
    nb[m.to] = np;
    return nb;
  }

  function count(b) {
    const o = { wm: 0, wk: 0, bm: 0, bk: 0 };
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p === 1) o.wm++; else if (p === 2) o.wk++; else if (p === -1) o.bm++; else if (p === -2) o.bk++; }
    return o;
  }

  function evaluate(b, side) {
    let s = 0, wTot = 0, bTot = 0;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const r = i >> 3, c = i & 7;
      const edge = (c === 0 || c === 7) ? -3 : 0;
      if (p === 1) { const v = 100 + r * 7 + (r >= 5 ? 12 : 0) + edge; s += v; wTot += 100; }
      else if (p === -1) { const v = 100 + (7 - r) * 7 + (r <= 2 ? 12 : 0) + edge; s -= v; bTot += 100; }
      else if (p === 2) { s += 330; wTot += 330; }
      else { s -= 330; bTot += 330; }
    }
    // Prefer trading down when ahead.
    if (wTot !== bTot) {
      const tot = wTot + bTot;
      s += Math.round((wTot - bTot) * (2400 - Math.min(tot, 2400)) / 8000);
    }
    return s * side;
  }

  const WIN = 100000;
  let nodes = 0, deadline = 0, stopped = false, useClock = true, rootBest = null;
  const killers = [];

  const sameMove = (a, b) => a && b && a.from === b.from && a.to === b.to && a.n === b.n && a.caps.join() === b.caps.join();

  function negamax(b, side, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && useClock && Date.now() > deadline) stopped = true;
    if (stopped) return 0;
    const ms = gen(b, side);
    if (!ms.length) return -WIN + ply;
    const capt = ms[0].n > 0;
    if (depth <= 0 && (!capt || ply >= 40)) return evaluate(b, side);
    if (ms.length > 1) {
      const k = killers[ply];
      const pref = ply === 0 ? rootBest : k;
      if (pref) { const i = ms.findIndex(m => sameMove(m, pref)); if (i > 0) { const t = ms[0]; ms[0] = ms[i]; ms[i] = t; } }
    }
    let best = -Infinity;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      const s = -negamax(apply(b, m), -side, depth - 1, -beta, -alpha, ply + 1);
      if (stopped) return 0;
      if (s > best) {
        best = s;
        if (ply === 0) rootBest = m;
        if (s > alpha) { alpha = s; if (s >= beta) { killers[ply] = m; break; } }
      }
    }
    return best;
  }

  function search(b, side, ms, maxDepth) {
    const t0 = Date.now();
    deadline = t0 + ms; stopped = false; nodes = 0; rootBest = null; killers.length = 0;
    let best = null, bestScore = 0, done = 0;
    for (let d = 1; d <= (maxDepth || 40); d++) {
      useClock = d > 1;
      const s = negamax(b, side, d, -Infinity, Infinity, 0);
      if (rootBest) best = rootBest;
      if (stopped) break;
      bestScore = s; done = d;
      if (Math.abs(s) > WIN - 500) break;
      if (Date.now() - t0 > ms * 0.5) break;
    }
    return { move: best, score: bestScore, depth: done, nodes, ms: Date.now() - t0 };
  }

  function think(b, side, diff) {
    const ms = gen(b, side);
    if (ms.length <= 1) return ms[0] || null;
    if (diff === 'easy') {
      useClock = false; stopped = false; killers.length = 0;
      const depth = Math.random() < 0.5 ? 1 : 2;
      let best = null, bv = -Infinity;
      for (const m of ms) {
        const s = -negamax(apply(b, m), -side, depth - 1, -Infinity, Infinity, 1);
        const v = s + (Math.abs(s) > WIN - 500 ? 0 : Math.random() * 90);
        if (v > bv) { bv = v; best = m; }
      }
      return best;
    }
    return search(b, side, diff === 'hard' ? 1500 : 600).move;
  }

  return { start, gen, apply, count, evaluate, search, think, WIN };
})();

// =========================================================================
// DAMA UI
// =========================================================================
function startCheckersGame(area) {
  const ui = bgFrame(area);
  const D = BGDama;
  let diff = bgLoad('bg_dama_diff_v1', 'normal');
  const score = bgLoad('bg_dama_score_v1', { w: 0, l: 0, d: 0 });
  const HUMAN = 1, AI = -1; // human plays White (moves first, bottom of the screen)
  let b, side, legal, sel, last, over, thinking, anim, hist, reps, quiet, status, token = 0;

  const keyOf = () => side + ':' + b.join('');

  function newGame() {
    token++;
    b = D.start(); side = HUMAN; sel = -1; last = null; over = false; thinking = false; anim = null;
    hist = []; reps = {}; quiet = 0; status = '';
    reps[keyOf()] = 1;
    const bn = ui.board.querySelector('.bg-banner'); if (bn) bn.remove();
    legal = D.gen(b, side);
    render();
  }

  function commit(m) {
    hist.push({ b, side, last, quiet, reps: Object.assign({}, reps) });
    const wasMan = Math.abs(b[m.from]) === 1;
    b = D.apply(b, m);
    last = m;
    quiet = (m.n || wasMan) ? 0 : quiet + 1;
    side = -side;
    const k = keyOf(); reps[k] = (reps[k] || 0) + 1;
    sel = -1; anim = null;
    legal = D.gen(b, side);
    checkEnd(reps[k]);
    render();
    if (!over && side === AI) queueAI();
  }

  // Plays the move step by step (multi-captures hop square to square).
  function play(m) {
    if (!m.n) { bgBeep(520, 0.06, 'triangle', 0.04); commit(m); return; }
    const my = token;
    sel = -1;
    anim = { m, step: 0 };
    render();
    const stepFn = () => {
      if (my !== token) return;
      anim.step++;
      bgBeep(380 + anim.step * 70, 0.07, 'triangle', 0.05);
      if (anim.step >= m.path.length) { bgLater(() => { if (my === token) commit(m); }, 160); render(); return; }
      render();
      bgLater(stepFn, 260);
    };
    bgLater(stepFn, 200);
  }

  function queueAI() {
    thinking = true;
    render();
    const my = token;
    bgLater(() => {
      if (my !== token || over) return;
      const m = D.think(b, side, diff);
      if (my !== token) return;
      thinking = false;
      if (m) play(m); else render();
    }, 60);
  }

  function checkEnd(repN) {
    const c = D.count(b);
    if (!legal.length) { finish(side === HUMAN ? 'l' : 'w', side === HUMAN ? 'Hamle yapacak taşın kalmadı.' : 'Rakibin hamle yapamıyor.'); return; }
    const wT = c.wm + c.wk, bT = c.bm + c.bk;
    // Sıradaki oyuncu son taşı hemen alabiliyorsa oyun sürer.
    if (wT === 1 && bT === 1 && (c.wk || c.bk) && !legal[0].n) finish('d', 'Dama ile tek taş: berabere.');
    else if (repN >= 3) finish('d', 'Üç kez aynı konum.');
    else if (quiet >= 80) finish('d', '40 hamledir taş alınmadı.');
  }

  function finish(res, reason) {
    over = true; thinking = false;
    if (res === 'w') { score.w++; bgBeep(780, 0.2); bgReport('win', 'checkers', { diff }); }
    else if (res === 'l') { score.l++; bgBeep(200, 0.3, 'sawtooth', 0.05); bgReport('lose', 'checkers'); }
    else { score.d++; bgReport('lose', 'checkers', { draw: true }); }
    bgSave('bg_dama_score_v1', score);
    status = reason;
    const title = res === 'w' ? '🎉 Kazandın!' : (res === 'l' ? '🤖 Yapay zeka kazandı' : '🤝 Berabere');
    { const bt = token; bgLater(() => bt === token && bgBanner(ui.board, title, `${reason}<br>Sen ${score.w} – ${score.l} AI • ${score.d} beraberlik`, '▶ Yeni Oyun', newGame), 600); }
  }

  function undo() {
    if (thinking || over || anim) return;
    let target = -1;
    for (let i = hist.length - 1; i >= 0; i--) if (hist[i].side === HUMAN) { target = i; break; }
    if (target < 0) { bgToast(area, 'Geri alınacak hamle yok'); return; }
    const h = hist[target];
    hist.length = target;
    b = h.b; side = h.side; last = h.last; quiet = h.quiet; reps = h.reps;
    sel = -1; legal = D.gen(b, side);
    bgBeep(300, 0.06, 'triangle', 0.04);
    render();
  }

  function tap(sq) {
    if (over || thinking || anim || side !== HUMAN) return;
    if (sel >= 0) {
      const m = legal.find(x => x.from === sel && x.to === sq);
      if (m) { play(m); return; }
    }
    if (b[sq] * HUMAN > 0 && sq !== sel) {
      if (legal.some(x => x.from === sq)) sel = sq;
      else { sel = -1; bgToast(area, legal[0] && legal[0].n ? `Taş almak zorunlu! (${legal[0].n} taş)` : 'Bu taş hareket edemiyor'); }
    } else sel = -1;
    render();
  }

  // Board as currently shown (mid-animation positions included).
  function viewBoard() {
    if (!anim) return b;
    const v = b.slice(), m = anim.m, p = v[m.from];
    v[m.from] = 0;
    for (let i = 0; i < anim.step && i < m.caps.length; i++) v[m.caps[i]] = 0;
    v[anim.step > 0 ? m.path[Math.min(anim.step, m.path.length) - 1] : m.from] = p;
    return v;
  }

  function render() {
    const bw = ui.board.clientWidth, bh = ui.board.clientHeight;
    const cs = Math.max(20, Math.floor(Math.min(bw - 4, bh - 4, 560) / 8)), size = cs * 8;
    const v = viewBoard();
    const targets = new Map();
    if (sel >= 0) legal.forEach(m => { if (m.from === sel) targets.set(m.to, m); });
    const movable = new Set();
    if (!over && !thinking && !anim && side === HUMAN && legal.length && legal[0].n) legal.forEach(m => movable.add(m.from));
    const trail = new Set(), pending = new Set(), lastCaps = new Set();
    const shown = anim ? anim.m : last;
    if (shown) {
      trail.add(shown.from);
      const upto = anim ? anim.step : shown.path.length;
      for (let i = 0; i < upto; i++) trail.add(shown.path[i]);
      if (anim) for (let i = anim.step; i < shown.caps.length; i++) pending.add(shown.caps[i]);
      else shown.caps.forEach(s => lastCaps.add(s));
    }
    const selPath = sel >= 0 ? new Set() : null;
    if (selPath) targets.forEach(m => { m.path.forEach(s => selPath.add(s)); m.caps.forEach(s => selPath.add('c' + s)); });
    let cells = '';
    for (let vr = 0; vr < 8; vr++) for (let vc = 0; vc < 8; vc++) {
      const r = 7 - vr, c = vc, sq = r * 8 + c;
      const light = (r + c) % 2 === 1;
      let ov = '';
      if (trail.has(sq)) ov += `<div style="position:absolute;inset:0;background:rgba(250,204,21,.4)"></div>`;
      if (lastCaps.has(sq)) ov += `<div style="position:absolute;inset:30%;border-radius:50%;background:rgba(239,68,68,.35)"></div>`;
      if (sq === sel) ov += `<div style="position:absolute;inset:0;background:rgba(101,122,86,.75)"></div>`;
      else if (selPath && selPath.has(sq) && !targets.has(sq)) ov += `<div style="position:absolute;inset:0;background:rgba(101,122,86,.3)"></div>`;
      const p = v[sq];
      let piece = '';
      if (p) {
        const white = p > 0, king = p === 2 || p === -2, d = Math.round(cs * 0.78);
        const ring = movable.has(sq) ? 'box-shadow:0 0 0 3px #FBBF24,0 3px 4px rgba(0,0,0,.45);' : 'box-shadow:0 3px 4px rgba(0,0,0,.45);';
        const doomed = pending.has(sq) || (selPath && selPath.has('c' + sq));
        const grad = white ? 'radial-gradient(circle at 35% 30%,#FFFDF7,#E9DCC6 55%,#BFA888)' : 'radial-gradient(circle at 35% 30%,#6B5544,#2B1F18 60%,#120C08)';
        const crown = king ? `<svg viewBox="0 0 100 100" width="${Math.round(d * 0.62)}" height="${Math.round(d * 0.62)}" style="pointer-events:none"><path d="M14 72 L20 32 L38 52 L50 24 L62 52 L80 32 L86 72 Z" fill="${white ? '#C2703D' : '#FBBF24'}" stroke="${white ? '#854A26' : '#FDE68A'}" stroke-width="4" stroke-linejoin="round"/></svg>` : '';
        piece = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;${doomed ? 'opacity:.45;' : ''}">
          <div style="width:${d}px;height:${d}px;border-radius:50%;background:${grad};border:2px solid ${white ? '#9C8257' : '#000'};${ring}display:flex;align-items:center;justify-content:center">
            <div style="width:68%;height:68%;border-radius:50%;border:2px solid ${white ? 'rgba(156,130,87,.55)' : 'rgba(255,255,255,.14)'};display:flex;align-items:center;justify-content:center">${crown}</div>
          </div></div>`;
      }
      const dot = targets.has(sq) ? `<div style="position:absolute;left:50%;top:50%;width:${Math.round(cs * 0.3)}px;height:${Math.round(cs * 0.3)}px;transform:translate(-50%,-50%);border-radius:50%;background:${targets.get(sq).n ? 'rgba(194,112,61,.85)' : 'rgba(40,30,20,.42)'}"></div>` : '';
      cells += `<div data-sq="${sq}" style="position:relative;width:${cs}px;height:${cs}px;background:${light ? '#E4C79A' : '#D2AD78'};box-shadow:inset 0 0 0 1px rgba(92,76,54,.35)">${ov}${piece}${dot}</div>`;
    }
    const banner = ui.board.querySelector('.bg-banner');
    ui.board.innerHTML = `<div style="position:relative;width:${size + 4}px;height:${size + 4}px;padding:2px;border-radius:10px;background:#5C4C36;box-shadow:0 10px 30px rgba(0,0,0,.45)">
      <div data-r="grid" style="display:grid;grid-template-columns:repeat(8,${cs}px);border-radius:8px;overflow:hidden">${cells}</div></div>`;
    if (banner) ui.board.appendChild(banner);
    ui.board.querySelector('[data-r="grid"]').onclick = e => { const c = e.target.closest('[data-sq]'); if (c) tap(+c.dataset.sq); };

    const c = D.count(b);
    let st;
    if (over) st = status;
    else if (thinking) st = '🤔 Düşünüyor…';
    else if (anim) st = anim.m.n ? `⚔️ ${anim.m.n} taş alınıyor` : '';
    else if (side === HUMAN) st = legal.length && legal[0].n ? `⚠️ Taş almak zorunlu (${legal[0].n})` : 'Sıra sende';
    else st = '';
    ui.info.innerHTML = bgPill('Sen', score.w) + bgPill('AI', score.l) + bgPill('🤝', score.d) +
      `<span class="px-2 py-1 rounded-lg bg-warm-900 border border-warm-700 whitespace-nowrap">⚪ ${c.wm + c.wk} · ⚫ ${c.bm + c.bk}</span>` +
      `<span class="text-warm-300 whitespace-nowrap">${st}</span>`;

    const dBtn = (k, label, on) => `<button type="button" data-diff="${k}" class="h-10 rounded-xl text-[13px] font-extrabold ${diff === k ? on + ' text-white' : 'bg-warm-800 text-warm-200'}">${label}</button>`;
    ui.ctrl.innerHTML = `
      <div class="grid grid-cols-3 gap-2 mb-2">
        ${dBtn('easy', '😊 Kolay', 'bg-sage-600')}${dBtn('normal', '🙂 Orta', 'bg-amber-600')}${dBtn('hard', '🧠 Zor', 'bg-terracotta-600')}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-act="undo" class="h-10 rounded-xl text-[12px] font-extrabold bg-warm-800 text-warm-100 ${thinking || over || anim ? 'opacity-50' : ''}">↶ Geri al</button>
        <button type="button" data-act="new" class="h-10 rounded-xl text-[12px] font-extrabold bg-terracotta-600 text-white">Yeni oyun</button>
      </div>`;
    ui.ctrl.querySelectorAll('[data-diff]').forEach(x => { x.onclick = () => { diff = x.dataset.diff; bgSave('bg_dama_diff_v1', diff); render(); }; });
    ui.ctrl.querySelector('[data-act="undo"]').onclick = undo;
    ui.ctrl.querySelector('[data-act="new"]').onclick = () => { if (!thinking) newGame(); };
  }

  newGame();
  return { resize: render, _debug: () => ({ get b() { return b; }, get side() { return side; }, get legal() { return legal; }, get thinking() { return thinking; }, get anim() { return anim; }, get over() { return over; }, tap }) };
}

// ------------------------------------------------------------ registration
(function bgRegisterBoardGames() {
  if (typeof BREAK_GAMES === 'undefined' || typeof BREAK_GAME_STARTERS === 'undefined') return;
  const add = (meta, fn) => {
    if (!BREAK_GAMES.some(g => g.id === meta.id)) BREAK_GAMES.push(meta);
    BREAK_GAME_STARTERS[meta.id] = fn;
  };
  add({ id: 'chess', name: 'Satranç', icon: '♟️', desc: 'Kendi satranç motorumuza karşı oyna: Kolay, Orta, Zor.', badge: 'vs AI' }, startChessGame);
  add({ id: 'checkers', name: 'Dama', icon: '⚫', desc: 'Türk daması: taş almak zorunlu, dama uçar.', badge: 'vs AI' }, startCheckersGame);
  // Daily games: listed in the "Günlük Oyunlar" section, not in the main grid.
  if (typeof BREAK_GAMES_DAILY !== 'undefined') {
    const addDaily = (meta, fn) => {
      if (!BREAK_GAMES_DAILY.some(g => g.id === meta.id)) BREAK_GAMES_DAILY.push(meta);
      BREAK_GAME_STARTERS[meta.id] = fn;
    };
    if (hasWheel()) addDaily({ id: 'wheel', name: 'Harf Çarkı', icon: '🎡', desc: 'Çarktaki harfleri birleştir, çapraz bulmacayı doldur.', badge: 'Günlük' }, startWheelGame);
    if (hasDailyPuzzles()) addDaily({ id: 'daily_puzzle', name: 'Günlük Satranç Bulmacası', icon: '🧩', desc: 'Lichess bulmacası, günde bir tane.', badge: 'Günlük' }, startDailyPuzzleGame);
  }
})();
