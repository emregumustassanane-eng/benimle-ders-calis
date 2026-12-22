"""Harf Çarkı (günlük çapraz kelime): js/wheel/<kod>.js -> window.BG_WHEEL
Her bulmaca önceden üretilir: kelimeler çarktaki harflerle yazılabilir ve ızgarada birbirine
bağlıdır; bu yüzden her bulmaca çözülebilir. Biçim: [harfler, [[kelime,x,y,yön]...], [bonus...]]"""
import io, json, os, random, re, sys
from collections import Counter
from wordfreq import top_n_list, zipf_frequency
import build_words as B
OUT = os.path.join(os.path.dirname(B.OUT if B.OUT.rstrip('/\\').endswith('words') else B.OUT), 'wheel')
OUT = os.environ.get('WHEEL_OUT') or OUT
os.makedirs(OUT, exist_ok=True)
N = 365

def pool_wikt(code):
    """Yaygın sözlük maddeleri (sıklık sırasıyla) + daha geniş bonus kümesi."""
    if code == 'tr':
        norm = lambda s: s; loc = 'abcçdefgğhıijklmnoöprsştuüvyzâîû'; bad = B.bad_words('tr'); stems = set(); names = set()
        norm = lambda s: s.replace('â', 'a').replace('î', 'i').replace('û', 'u')
    else:
        c = B.L[code]; norm = c['norm']; loc = {ch.lower() for r in c['keys'] for ch in r if ch not in '+-'}
        bad = B.bad_words(c['bad']); stems = B.dic_stems(c['dic'], c.get('enc')) or set()
        names = B.cap_names(exclude=c['dic']) if code not in ('ru', 'uk', 'ar', 'fa', 'de') else set()
    wk = B.load_wikt(code, B.AR_TASHKEEL_STRIP if code in ('ar', 'fa') else (lambda w: w))
    main, bonus, seen = [], set(), set()
    for rank, w in enumerate(top_n_list(code, 150000, wordlist='best')):
        if re.search(r"[-'ß\u200c.]", w): continue
        nw = norm(w).lower()
        if not 3 <= len(nw) <= 7 or any(ch not in loc for ch in nw) or nw in seen or w in bad or nw in bad: continue
        cand = [x for x in ((w, w.capitalize()) if code == 'de' else (w,)) if x in wk and wk[x]['lemma']]
        if not cand or w in names: continue
        e = wk[cand[0]]
        if e.get('vulgar') or e['bad']: continue
        if stems and code != 'ar' and cand[0] not in stems: continue
        seen.add(nw); bonus.add(nw)
        if e['func'] or (e['form'] and not (stems and cand[0] in stems)): continue
        if zipf_frequency(w, code) < (2.6 if code in ('ar', 'fa', 'uk') else 3.1): continue
        main.append(nw)
    return main, bonus

def pool_en():
    stems = {w for w in B.dic_stems('en_US.dic', None) if w == w.lower()}
    bad = B.bad_words('en'); main, bonus = [], set()
    func = set('the and that this with from they have were been their there would could should what when which whom whose than then them these those your yours ours into onto upon isn'.split())
    for w in top_n_list('en', 60000, wordlist='best'):
        if not re.fullmatch('[a-z]{3,7}', w) or w not in stems or w in bad: continue
        bonus.add(w)
        if w in func or zipf_frequency(w, 'en') < 3.4: continue
        main.append(w)
    return main, bonus

def pool_ja():
    import pykakasi
    kks = pykakasi.kakasi(); wk = B.load_wikt('ja'); bad = B.bad_words('ja'); main, bonus, seen = [], set(), set()
    for rk, w in enumerate(top_n_list('ja', 60000, wordlist='best')):
        if not re.fullmatch(r'[\u3040-\u30ff\u4e00-\u9fffー]+', w) or not re.search(r'[\u4e00-\u9fff\u30a0-\u30ff]', w) or w in bad: continue
        e = wk.get(w)
        if not e or not e['lemma'] or e['func'] or e.get('vulgar'): continue
        h = ''.join(x['hira'] for x in kks.convert(w))
        if not 2 <= len(h) <= 6 or not re.fullmatch('[\u3041-\u3093ー]+', h) or h in seen: continue
        seen.add(h); bonus.add(h)
        if rk < 14000: main.append(h)
    return main, bonus

def layout(words, rnd, size):
    """İlk kelime yatay; sonrakiler ortak harften dik geçer. (x,y,yön) listesi ya da None."""
    grid = {}; out = []
    def fits(w, x, y, d):
        dx, dy = (1, 0) if d == 0 else (0, 1); cross = 0
        if (x - dx, y - dy) in grid or (x + dx * len(w), y + dy * len(w)) in grid: return False
        for i, ch in enumerate(w):
            p = (x + dx * i, y + dy * i)
            if p in grid:
                if grid[p] != ch: return False
                cross += 1
            elif (p[0] + dy, p[1] + dx) in grid or (p[0] - dy, p[1] - dx) in grid: return False
        return cross > 0 and cross < len(w)
    def put(w, x, y, d):
        for i, ch in enumerate(w): grid[(x + (i if d == 0 else 0), y + (i if d else 0))] = ch
        out.append([w, x, y, d])
    put(words[0], 0, 0, 0)
    for w in words[1:]:
        opts = []
        for (gx, gy), ch in list(grid.items()):
            for i, c in enumerate(w):
                if c != ch: continue
                for d in (0, 1):
                    x, y = (gx - i, gy) if d == 0 else (gx, gy - i)
                    if not fits(w, x, y, d): continue
                    xs = [p[0] for p in grid] + [x, x + (len(w) - 1 if d == 0 else 0)]; ys = [p[1] for p in grid] + [y, y + (len(w) - 1 if d else 0)]
                    bw, bh = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
                    if bw <= size and bh <= size: opts.append((bw * bh + rnd.random(), x, y, d))
        if opts: _, x, y, d = min(opts); put(w, x, y, d)
    mx = min(o[1] if o[3] == 0 else o[1] for o in out); my = min(o[2] for o in out)
    return [[w, x - mx, y - my, d] for w, x, y, d in out]

def make(code):
    rnd = random.Random(code); puzzles = []
    if code == 'zh':
        w, _ = B.build_zh(); ids = [x[0] for x in w[4][:700] if len(set(x[0])) == 4]
        by = {}
        for x in ids:
            for ch in x: by.setdefault(ch, []).append(x)
        used = Counter()
        for x in ids * 4:
            if len(puzzles) >= N: break
            near = [y for ch in x for y in by[ch] if y != x and used[y] < 4]; rnd.shuffle(near)
            for y in near:
                far = [z for ch in x + y for z in by[ch] if z not in (x, y) and used[z] < 4]
                if not far: continue
                z = rnd.choice(far); ws = [x, y, z]; lay = layout(ws, rnd, 8)
                need = Counter()
                for q in ws: need |= Counter(q)
                if len(lay) == 3 and sum(need.values()) <= 10 and not any(set(p[1][i][0] for i in range(3)) == set(ws) for p in puzzles):
                    letters = list(need.elements()); rnd.shuffle(letters); puzzles.append([''.join(letters), lay, []])
                    for q in ws: used[q] += 1
                    break
    else:
        main, bonus = pool_en() if code == 'en' else pool_ja() if code == 'ja' else pool_wikt(code)
        lo, hi = (2, 5) if code == 'ja' else (3, 7)
        cnt = {w: Counter(w) for w in bonus}; mainset = set(main); rank = {w: i for i, w in enumerate(main)}
        bl = (5, 6) if code in ('ja', 'ar', 'fa') else (6, 7)
        bases = [w for w in main[:9000] if len(w) in bl]; seen = set()
        minw = 4 if code == 'ja' else 5
        cands = []
        for b in bases:
            key = ''.join(sorted(b))
            if key in seen: continue
            seen.add(key); cb = Counter(b); sb = set(b)
            subs = [w for w in cnt if w != b and set(w) <= sb and not cnt[w] - cb]
            good = sorted((w for w in subs if w in mainset), key=lambda w: rank[w])
            if len(good) + 1 < minw: continue
            cands.append((b, good, subs))
        cands = cands[:N * 2]; rnd.shuffle(cands)
        for b, good, subs in cands:
            if len(puzzles) >= N: break
            pick = good[:8]; pick.sort(key=lambda w: (-len(w), rank[w]))
            best = max((layout([b] + rnd.sample(pick, len(pick)) if t else [b] + pick, rnd, 8) for t in range(6)), key=len)[:9]
            if len(best) < minw: continue
            letters = list(b); 
            while ''.join(letters) == b: rnd.shuffle(letters)
            inn = {w[0] for w in best}
            puzzles.append([''.join(letters), best, sorted((w for w in subs if w not in inn), key=lambda w: rank.get(w, 1e9))[:20]])
    # doğrulama: her kelime çarktan yazılabilir, ızgara tutarlı ve tek parça
    for L_, ws, bo in puzzles:
        c = Counter(L_); g = {}
        for w, x, y, d in ws:
            assert not Counter(w) - c, (code, w, L_)
            assert x >= 0 and y >= 0
            for i, ch in enumerate(w):
                p = (x + (i if d == 0 else 0), y + (i if d else 0)); assert g.setdefault(p, ch) == ch
        st = [next(iter(g))]; vis = set(st)
        while st:
            x, y = st.pop()
            for q in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if q in g and q not in vis: vis.add(q); st.append(q)
        assert len(vis) == len(g)
    js = '// Otomatik üretildi (hymt/build_wheel.py). Kaynaklar: Wiktionary/kaikki.org (CC BY-SA 4.0), wordfreq (CC BY-SA 4.0), Hunspell.\nwindow.BG_WHEEL = ' + json.dumps(dict(lang=code, p=puzzles), ensure_ascii=False, separators=(',', ':')) + ';\n'
    io.open(os.path.join(OUT, code + '.js'), 'w', encoding='utf-8', newline='\n').write(js)
    av = sum(len(p[1]) for p in puzzles) / max(1, len(puzzles))
    print(code, len(puzzles), 'bulmaca, ort. kelime %.1f, %d KB' % (av, len(js.encode()) // 1024), [(p[0], [w[0] for w in p[1]]) for p in puzzles[:2]], flush=True)

if __name__ == '__main__':
    for c in sys.argv[1:]: make(c)
