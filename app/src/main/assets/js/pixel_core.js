// =========================================================================
// PIXEL CORE: shared tiny-grid drawing helpers used by the avatar and the
// room scene. Same look as the pet sprites: shapes are painted onto a small
// grid of hex colors, then an outline pass traces them with a dark 1px line
// and the result is blitted 1 grid cell = 1 canvas pixel (the scene canvas
// is scaled up with image-rendering: pixelated).
// =========================================================================
const PX_OUTLINE = '#2a1f24';

function pxShade(hex, amt) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function makePixelGrid(w, h) {
  const cells = Array.from({ length: h }, () => Array(w).fill(null));
  const g = {
    w, h, cells, ox: 0, oy: 0,
    set(x, y, c) {
      x = Math.round(x + g.ox); y = Math.round(y + g.oy);
      if (x >= 0 && y >= 0 && x < w && y < h) cells[y][x] = c;
    },
    get(x, y) {
      return (x >= 0 && y >= 0 && x < w && y < h) ? cells[y][x] : null;
    },
    rect(x, y, rw, rh, c) {
      for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) g.set(x + i, y + j, c);
    },
    ell(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) g.set(x, y, c);
        }
      }
    },
    poly(pts, c) {
      const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
        for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
          const px = x + 0.5, py = y + 0.5;
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) g.set(x, y, c);
        }
      }
    },
    line(x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        g.set(x0, y0, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    dots(list, c, size = 1) {
      list.forEach(([x, y]) => g.rect(x, y, size, size, c));
    }
  };
  return g;
}

// Darkens `shadeColors` where they border empty space below/right, then
// outlines every filled shape. `opts.noOutline` colors (steam, glows) are
// left without a border.
function finishPixelGrid(g, shadeColors = [], opts = {}) {
  const c = g.cells, map = new Map(shadeColors.map(col => [col, pxShade(col, -0.18)]));
  if (map.size) {
    const toShade = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const col = c[y][x];
      if (map.has(col) && (g.get(x, y + 1) === null || g.get(x + 1, y) === null)) toShade.push([x, y, map.get(col)]);
    }
    toShade.forEach(([x, y, col]) => { c[y][x] = col; });
  }
  if (opts.outline === false) return g;
  const outlineCol = opts.outlineColor || PX_OUTLINE, outline = [];
  const skip = new Set(opts.noOutline || []);
  const solid = (x, y) => { const v = g.get(x, y); return v !== null && !skip.has(v); };
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (c[y][x] !== null) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) outline.push([x, y]);
  }
  outline.forEach(([x, y]) => { c[y][x] = outlineCol; });
  return g;
}

function pixelGridToCanvas(g, scale = 1) {
  const cv = document.createElement('canvas');
  cv.width = g.w * scale; cv.height = g.h * scale;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const col = g.cells[y][x];
    if (!col) continue;
    ctx.fillStyle = col;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  }
  return cv;
}

// Builds (and caches by key) a sprite canvas: draw(g) paints the grid.
const pxSpriteCache = new Map();
function pxSprite(key, w, h, draw, shadeColors, opts) {
  if (pxSpriteCache.has(key)) return pxSpriteCache.get(key);
  const g = makePixelGrid(w, h);
  draw(g);
  finishPixelGrid(g, shadeColors || [], opts || {});
  const cv = pixelGridToCanvas(g, 1);
  pxSpriteCache.set(key, cv);
  return cv;
}

// Upscales any small canvas into a PNG data URL (for <img> thumbnails).
function pxCanvasToDataUrl(cv, scale = 4) {
  const out = document.createElement('canvas');
  out.width = cv.width * scale; out.height = cv.height * scale;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}
