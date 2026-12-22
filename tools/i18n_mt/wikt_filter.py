"""Vikisözlük (kaikki.org / wiktextract, CC BY-SA) akışını süzer: wikt/<kod>.jsonl
Satır: {w, pos, g: ilk gerçek anlam, tags, form: yalnızca çekimli biçim mi}"""
import sys, json, gzip, io, os, urllib.request
code = sys.argv[1]
EN = {'uk': 'Ukrainian', 'ar': 'Arabic', 'fa': 'Persian'}
url = ('https://kaikki.org/dictionary/%s/kaikki.org-dictionary-%s.jsonl' % (EN[code], EN[code])) if code in EN else \
      'https://kaikki.org/%swiktionary/raw-wiktextract-data.jsonl.gz' % code
r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'python-urllib'}), timeout=120)
f = r if code in EN else gzip.GzipFile(fileobj=io.BufferedReader(r, 1 << 20))
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wikt', code + '.jsonl')
need = ('"lang_code": "%s"' % code).encode()
n = k = 0
with io.open(out + '.tmp', 'w', encoding='utf-8') as o:
    for line in f:
        n += 1
        if need not in line: continue
        try: d = json.loads(line)
        except ValueError: continue
        w = d.get('word') or ''
        if d.get('lang_code') != code or not 2 <= len(w) <= 10 or ' ' in w: continue
        g = ''; tags = set(d.get('tags') or []); form = True; first = None
        for s in d.get('senses') or []:
            st = set(s.get('tags') or [])
            if s.get('form_of') or s.get('alt_of') or 'form-of' in st or 'alt-of' in st: continue
            gl = s.get('glosses') or []
            if not gl: continue
            form = False
            if first is None: first = st; g = gl[-1] if len(gl) == 1 else ' '.join(gl[:2])
        row = dict(w=w, pos=d.get('pos') or '', pt=d.get('pos_title') or '', g=' '.join(g.split())[:200], tags=sorted(tags | (first or set())), form=form)
        if d.get('sounds') and code == 'ja': row['f'] = [x.get('form') for x in (d.get('forms') or [])][:4]
        o.write(json.dumps(row, ensure_ascii=False) + '\n'); k += 1
os.replace(out + '.tmp', out)
print(code, 'satir', n, 'alinan', k, flush=True)
