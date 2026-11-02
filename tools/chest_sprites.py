"""Gemini'nin eflatun (#FF00FF) zeminli 4 karelik sandık görsellerini
app/src/main/assets/chests/<id>_<kare>.png dosyalarına böler.

Zemin renk karıştırmayla çıkarılır, böylece kenarlarda beyaz/pembe hare kalmaz.
Kareler aynı boyda ve tabanları hizalı üretilir; uygulama onları art arda oynatır.

Kullanım: python tools/chest_sprites.py <ham_gorsel_klasoru>
Klasörde wood, notebook, library, lab, observatory, golden, cosmic adlı görseller olmalı.
"""
import os
import sys

import numpy as np
from PIL import Image

IDS = ['wood', 'notebook', 'library', 'lab', 'observatory', 'golden', 'cosmic']
FRAMES = 4
OUT_W = 192
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'chests')


def unkey(rgb):
    """Eflatunu alfa kanalına çevirir ve pikselden zemin rengini geri çıkarır."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # Yalnızca kırmızı ve mavisi birlikte parlak olan pikseller zemin sayılır;
    # koyu pembe sandık gövdesi böylece saydamlaşmaz.
    low = np.minimum(r, b)
    gate = np.clip((low - 140) / 60, 0, 1)
    magenta = np.clip(low - g, 0, 255) / 255.0 * gate
    alpha = np.clip(1.0 - (magenta - 0.08) / 0.62, 0, 1)
    alpha[alpha < 0.12] = 0
    alpha[-48:, -48:] = 0  # ekran görüntüsündeki fare imleci
    a = np.maximum(alpha, 1e-3)[..., None]
    key = np.array([255.0, 0.0, 255.0])
    fg = np.clip((rgb - (1 - a) * key) / a, 0, 255)
    return fg, alpha


def drop_specks(alpha):
    """Sandıktan kopuk küçük kırıntıları (imleç, tek tük kıvılcım) siler."""
    h, w = alpha.shape
    seen = np.zeros((h, w), bool)
    solid = alpha > 0.5
    comps = []
    for sy, sx in zip(*np.nonzero(solid)):
        if seen[sy, sx]:
            continue
        stack, cells = [(sy, sx)], []
        seen[sy, sx] = True
        while stack:
            y, x = stack.pop()
            cells.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and solid[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        comps.append(cells)
    biggest = max((len(c) for c in comps), default=0)
    for c in comps:
        if len(c) < biggest * 0.02:
            for y, x in c:
                alpha[y, x] = 0
    return alpha


def split_columns(alpha):
    """Dolu sütun gruplarından en geniş 4 tanesi karelerdir; gerekirse eşit böler."""
    cols = (alpha > 0.5).sum(axis=0) > 2
    runs, start = [], None
    for x, on in enumerate(cols):
        if on and start is None:
            start = x
        elif not on and start is not None:
            runs.append((start, x))
            start = None
    if start is not None:
        runs.append((start, len(cols)))
    big = sorted(sorted(runs, key=lambda r: r[0] - r[1])[:FRAMES])
    span = np.nonzero(cols)[0]
    width = span[-1] - span[0]
    if len(big) == FRAMES and all((e - s) > width / (FRAMES * 2) for s, e in big):
        return big
    step = (span[-1] + 1 - span[0]) / FRAMES
    return [(int(span[0] + i * step), int(span[0] + (i + 1) * step)) for i in range(FRAMES)]


def main(raw_dir):
    os.makedirs(OUT, exist_ok=True)
    for cid in IDS:
        src = next((os.path.join(raw_dir, cid + e) for e in ('.png', '.jpg') if os.path.exists(os.path.join(raw_dir, cid + e))), None)
        if not src:
            print('YOK', cid)
            continue
        rgb = np.asarray(Image.open(src).convert('RGB'), dtype=np.float64)
        fg, alpha = unkey(rgb)
        alpha = drop_specks(alpha)
        crops = []
        for s, e in split_columns(alpha):
            rows = np.nonzero((alpha[:, s:e] > 0.5).sum(axis=1) > 1)[0]
            cols = np.nonzero((alpha[:, s:e] > 0.5).sum(axis=0) > 0)[0]
            box = (s + cols[0], rows[0], s + cols[-1] + 1, rows[-1] + 1)
            premul = fg * alpha[..., None]
            rgba = np.dstack([premul, alpha * 255]).astype(np.uint8)
            crops.append(Image.fromarray(rgba, 'RGBA').crop(box))
        w = max(c.width for c in crops)
        h = max(c.height for c in crops)
        scale = OUT_W / w
        size = (OUT_W, max(1, round(h * scale)))
        total = 0
        for i, c in enumerate(crops):
            canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
            canvas.paste(c, ((w - c.width) // 2, h - c.height))
            small = np.asarray(canvas.resize(size, Image.BOX), dtype=np.float64)
            a = small[..., 3:4] / 255.0
            rgb_small = np.where(a > 0, small[..., :3] / np.maximum(a, 1e-3), 0)
            # Yarı saydam kenar pikselleri atılır: açık zeminde pembe hare kalmasın.
            al = small[..., 3].copy()
            al[al < 110] = 0
            # Sınırdaki pembemsi pikselleri de sil.
            rgbf = np.clip(rgb_small, 0, 255)
            pinky = (np.minimum(rgbf[..., 0], rgbf[..., 2]) - rgbf[..., 1]) > 45
            solid = al > 0
            edge = solid & ~(np.roll(solid, 1, 0) & np.roll(solid, -1, 0) & np.roll(solid, 1, 1) & np.roll(solid, -1, 1))
            al[edge & pinky] = 0
            final = np.dstack([np.clip(rgb_small, 0, 255), al]).astype(np.uint8)
            img = Image.fromarray(final, 'RGBA').quantize(colors=128, method=Image.FASTOCTREE)
            path = os.path.join(OUT, '%s_%d.png' % (cid, i))
            img.save(path, optimize=True)
            total += os.path.getsize(path)
        print(cid, size, total // 1024, 'KB')


def recolor(src_id, dst_id, shade):
    """Gemini limiti dolduğunda geçici sandık: var olan karelerin renklerini değiştirir."""
    for i in range(FRAMES):
        im = Image.open(os.path.join(OUT, '%s_%d.png' % (src_id, i))).convert('RGBA')
        a = np.asarray(im)[..., 3]
        hsv = np.asarray(im.convert('RGB').convert('HSV'), dtype=np.float64)
        out = shade(hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255, a)
        h2, s2, v2 = out
        hsv2 = np.dstack([np.mod(h2, 360) * 255 / 360, np.clip(s2, 0, 1) * 255, np.clip(v2, 0, 1) * 255]).astype(np.uint8)
        rgb = np.asarray(Image.fromarray(hsv2, 'HSV').convert('RGB'))
        res = Image.fromarray(np.dstack([rgb, a]), 'RGBA').quantize(colors=128, method=Image.FASTOCTREE)
        res.save(os.path.join(OUT, '%s_%d.png' % (dst_id, i)), optimize=True)


def shade_golden(h, s, v, a):
    blue = (h > 185) & (h < 260) & (s > 0.35)
    metal = s < 0.3
    h2 = np.where(blue, 45, np.where(metal, 48, h))
    s2 = np.where(blue, 0.82, np.where(metal, 0.18, s))
    v2 = np.where(blue, np.minimum(1, v * 1.75 + 0.12), np.where(metal, np.minimum(1, v * 1.12), v))
    return h2, s2, v2


def shade_cosmic(h, s, v, a):
    copper = ((h < 40) | (h > 345)) & (s > 0.4) & (v > 0.3)
    body = (h > 230) & (h < 300) & (v < 0.5)
    h2 = np.where(copper, 188, np.where(body, 250, h))
    s2 = np.where(copper, 0.7, np.where(body, 0.75, s))
    v2 = np.where(copper, np.minimum(1, v * 1.2), np.where(body, v * 0.7, v))
    # Gövdeye sabit konumlu yıldızlar
    yy, xx = np.indices(h.shape)
    stars = body & (a > 0) & (((xx * 7 + yy * 13) % 97) == 0)
    s2 = np.where(stars, 0.1, s2)
    v2 = np.where(stars, 1.0, v2)
    return h2, s2, v2


if __name__ == '__main__':
    main(sys.argv[1])
    if not os.path.exists(os.path.join(sys.argv[1], 'golden.jpg')) and not os.path.exists(os.path.join(sys.argv[1], 'golden.png')):
        recolor('library', 'golden', shade_golden)
    if not os.path.exists(os.path.join(sys.argv[1], 'cosmic.jpg')) and not os.path.exists(os.path.join(sys.argv[1], 'cosmic.png')):
        recolor('lab', 'cosmic', shade_cosmic)
