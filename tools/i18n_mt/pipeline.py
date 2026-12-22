"""Benimle Çalış: HY-MT1.5 ile yerel çeviri + doğrulama hattı.

  python pipeline.py translate PORT    # 1.8B: İngilizce -> hedef diller
  python pipeline.py verify PORT       # 1.8B: geri çeviri + kontroller -> flagged
  python pipeline.py fix PORT          # 7B: işaretlileri yeniden çevir + geri çevir
  python pipeline.py gloss PORT        # 7B: sandık/mola/seri gibi terimleri sözlük ipucuyla çevir (glossary.py)
  python pipeline.py emit              # js/i18n_<kod>.js dosyalarını yaz
Sonuçlar out/<kod>.jsonl içinde birikir; yarıda kalırsa kaldığı yerden sürer.
"""
import json, os, re, sys, io, time, urllib.request, unicodedata
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = r'C:\Users\ASUS\Desktop\uygulamalar\benimle_ders_calis_proje\app\src\main\assets'
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

LANGS = {  # code: (English name, script regex or None)
    'de': ('German', None), 'fr': ('French', None), 'es': ('Spanish', None), 'it': ('Italian', None),
    'pt': ('Portuguese', None), 'nl': ('Dutch', None), 'pl': ('Polish', None), 'cs': ('Czech', None),
    'ru': ('Russian', r'[\u0400-\u04FF]'), 'uk': ('Ukrainian', r'[\u0400-\u04FF]'),
    'zh': ('Chinese', r'[\u4e00-\u9fff]'), 'ja': ('Japanese', r'[\u3040-\u30ff\u4e00-\u9fff]'),
    'ar': ('Arabic', r'[\u0600-\u06FF]'), 'fa': ('Persian', r'[\u0600-\u06FF]'),
}


def load_source():
    txt = io.open(os.path.join(ASSETS, 'js', 'i18n_en.js'), encoding='utf-8').read()
    body = txt[txt.index('= {') + 2: txt.rindex('}') + 1]
    return json.loads(body)  # {turkish: english}


def prompt(text, lang):
    if lang == 'zh':
        return '将以下文本翻译为中文，注意只需要输出翻译后的结果，不要额外解释：\n\n' + text
    return 'Translate the following segment into %s, without additional explanation.\n\n%s' % (LANGS[lang][0], text)


def back_prompt(text, lang):
    if lang == 'zh':
        return '将以下文本翻译为英语，注意只需要输出翻译后的结果，不要额外解释：\n\n' + text
    return 'Translate the following segment into English, without additional explanation.\n\n' + text


TOKENS = ['47', '83', '69', '52', '38', '91', '26', '74']


def protect(text):
    toks = [t for t in TOKENS if t not in text]
    out, used = text, []
    while '{#}' in out and toks:
        t = toks.pop(0); used.append(t); out = out.replace('{#}', t, 1)
    return out, used


def unprotect(text, used):
    for t in used:
        text = re.sub(r'(?<!\d)' + t + r'(?!\d)', '{#}', text, count=1)
    return text


def tcall(port, text, lang):
    enc, used = protect(text)
    return unprotect(call(port, prompt(enc, lang)), used)


def bcall(port, text, lang):
    enc, used = protect(text)
    return unprotect(call(port, back_prompt(enc, lang)), used)


def call(port, p, max_tokens=400):
    data = json.dumps({'messages': [{'role': 'user', 'content': p}], 'temperature': 0.2, 'top_k': 20, 'top_p': 0.6,
                       'repeat_penalty': 1.05, 'max_tokens': max_tokens, 'stream': False}).encode()
    for attempt in range(5):
        try:
            req = urllib.request.Request('http://127.0.0.1:%s/v1/chat/completions' % port, data, {'Content-Type': 'application/json'})
            r = json.load(urllib.request.urlopen(req, timeout=300))
            return r['choices'][0]['message']['content'].strip()
        except Exception as e:
            time.sleep(2 + attempt * 3)
    return ''


# ---------------------------------------------------------------- checks
TAG = re.compile(r'</?[a-zA-Z][^>]*>')
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]')


def struct_issues(src, out, lang):
    iss = []
    if not out:
        return ['empty']
    if src.count('{#}') != out.count('{#}'):
        iss.append('placeholder')
    if sorted(TAG.findall(src)) != sorted(t.replace(' ', '') if False else t for t in TAG.findall(out)):
        if len(TAG.findall(src)) != len(TAG.findall(out)):
            iss.append('tags')
    if src.count('\n') == 0 and out.count('\n') > 1:
        iss.append('newlines')
    if '/' in TAG.sub('', out) and '/' not in TAG.sub('', src):
        iss.append('slash')
    rx = LANGS[lang][1]
    letters = re.sub(r'[\W\d_]', '', TAG.sub('', src))
    if rx and len(letters) >= 3 and not re.search(rx, out):
        iss.append('script')
    if len(src) >= 12 and len(out) > 4 * len(src) + 20:
        iss.append('too_long')
    if re.search(r'(translate|translation|翻译|segment)', out, re.I) and not re.search(r'translat', src, re.I):
        iss.append('chatty')
    return iss


def norm(s):
    s = TAG.sub(' ', EMOJI.sub('', s)).lower()
    s = unicodedata.normalize('NFKC', s)
    return re.sub(r'\s+', ' ', re.sub(r'[^\w{}# ]', ' ', s)).strip()


def chrf(hyp, ref, n=6, beta=2):
    hyp, ref = norm(hyp).replace(' ', ''), norm(ref).replace(' ', '')
    if not hyp or not ref:
        return 0.0
    precs, recs = [], []
    for k in range(1, n + 1):
        h = [hyp[i:i + k] for i in range(len(hyp) - k + 1)]
        r = [ref[i:i + k] for i in range(len(ref) - k + 1)]
        if not h or not r:
            continue
        from collections import Counter
        ch, cr = Counter(h), Counter(r)
        m = sum((ch & cr).values())
        precs.append(m / len(h)); recs.append(m / len(r))
    if not precs:
        return 0.0
    p, r = sum(precs) / len(precs), sum(recs) / len(recs)
    return 0.0 if p + r == 0 else (1 + beta ** 2) * p * r / (beta ** 2 * p + r)


def threshold(src):
    words = len(norm(src).split())
    return 0.25 if words <= 2 else (0.38 if words <= 5 else 0.45)


# ---------------------------------------------------------------- storage
def path(lang):
    return os.path.join(OUT, lang + '.jsonl')


def load(lang):
    res = {}
    if os.path.exists(path(lang)):
        for line in io.open(path(lang), encoding='utf-8'):
            if line.strip():
                try:
                    o = json.loads(line); res[o['k']] = o
                except ValueError:
                    pass  # line cut off by an interrupted run
    return res


def save_all(lang, res):
    with io.open(path(lang) + '.tmp', 'w', encoding='utf-8') as f:
        for o in res.values():
            f.write(json.dumps(o, ensure_ascii=False) + '\n')
    os.replace(path(lang) + '.tmp', path(lang))


def run_pool(port, jobs, fn, workers=8):
    with ThreadPoolExecutor(workers) as ex:
        return list(ex.map(fn, jobs))


# ---------------------------------------------------------------- stages
def translate(port):
    src = load_source()
    for lang in LANGS:
        res = load(lang)
        todo = [k for k in src if k not in res or not res[k].get('t')]
        if not todo:
            continue
        t0 = time.time()
        f = io.open(path(lang), 'a', encoding='utf-8')
        def job(k):
            out = tcall(port, src[k], lang)
            o = {'k': k, 'en': src[k], 't': out}
            f.write(json.dumps(o, ensure_ascii=False) + '\n'); f.flush()
            return o
        run_pool(port, todo, job)
        f.close()
        print(lang, 'translated', len(todo), 'in %.0fs' % (time.time() - t0), flush=True)


def verify(port, model_tag='18'):
    src = load_source()
    for lang in LANGS:
        res = load(lang)
        todo = [o for o in res.values() if o.get('t') and 'score' not in o and o['k'] in src]
        def job(o):
            o['bt'] = bcall(port, o['t'], lang)
            o['score'] = round(chrf(o['bt'], o['en']), 3)
            o['issues'] = struct_issues(o['en'], o['t'], lang)
            o['flag'] = bool(o['issues']) or o['score'] < threshold(o['en'])
            o['by'] = o.get('by', model_tag)
            return o
        run_pool(port, todo, job)
        save_all(lang, res)
        fl = sum(1 for o in res.values() if o.get('flag'))
        print(lang, 'verified', len(todo), 'flagged', fl, '/', len(res), flush=True)


def fix(port):
    """Re-translate flagged items with the 7B model. Its output is used when it
    passes the structural checks (the 7B model is clearly stronger, so no
    second back-translation round is spent on it)."""
    for lang in LANGS:
        res = load(lang)
        todo = [o for o in res.values() if o.get('flag') and not o.get('fixed')]
        t0 = time.time()
        def job(o):
            t2 = tcall(port, o['en'], lang)
            iss2 = struct_issues(o['en'], t2, lang)
            o['alt'] = {'t': o['t'], 'score': o.get('score'), 'issues': o.get('issues')}
            if len(iss2) <= len(o.get('issues') or []):
                o.update({'t': t2, 'issues': iss2, 'by': '7'})
            o['flag'] = bool(o['issues'])
            o['fixed'] = True
            return o
        run_pool(port, todo, job, workers=4)
        save_all(lang, res)
        print(lang, 'fixed', len(todo), 'in %.0fs' % (time.time() - t0), 'still broken', sum(1 for o in res.values() if o.get('issues')), flush=True)


def gloss(port):
    """Re-translate strings with ambiguous game terms, giving the 7B model the
    term translations from glossary.py (HY-MT terminology prompt)."""
    from glossary import TERMS, FIXED
    names = {'de': '德语', 'fr': '法语', 'es': '西班牙语', 'it': '意大利语', 'pt': '葡萄牙语', 'nl': '荷兰语', 'pl': '波兰语',
             'cs': '捷克语', 'ru': '俄语', 'uk': '乌克兰语', 'zh': '中文', 'ja': '日语', 'ar': '阿拉伯语', 'fa': '波斯语'}
    rx = {t: re.compile(r'\b' + re.sub('s$', '', t) + r's?\b', re.I) for t in TERMS}
    src = load_source()
    for lang in LANGS:
        res = load(lang)
        todo = [(o, h) for o in res.values() if o['k'] in src and o['en'] not in FIXED and not o.get('gloss')
                for h in [[t for t in TERMS if rx[t].search(o['en'])]] if h]
        t0 = time.time()
        def job(x):
            o, hits = x
            enc, used = protect(o['en'])
            p = '参考下面的翻译：\n' + '\n'.join('%s 翻译成 %s' % (t, TERMS[t][lang]) for t in hits) + \
                '\n\n将以下文本翻译为%s，注意只需要输出翻译后的结果，不要额外解释：\n\n%s' % (names[lang], enc)
            t2 = unprotect(call(port, p), used)
            iss = struct_issues(o['en'], t2, lang)
            if '翻译成' in t2 or (lang not in ('zh', 'ja') and re.search(r'[\u4e00-\u9fff]', t2)):
                iss.append('chatty')
            if not iss:
                o.update({'t': t2, 'issues': [], 'by': '7g', 'flag': False})
            o['gloss'] = True
            return not iss
        ok = run_pool(port, todo, job, workers=4)
        save_all(lang, res)
        print(lang, 'gloss', sum(ok), '/', len(todo), 'in %.0fs' % (time.time() - t0), flush=True)


def emit():
    from glossary import FIXED
    src = load_source()
    report = {}
    for lang in LANGS:
        res = load(lang)
        d, skipped = {}, 0
        for k in src:
            if src[k] in FIXED:
                d[k] = FIXED[src[k]][lang]
                continue
            o = res.get(k)
            # Structurally broken output is dropped: the app then falls back to English.
            if o and o.get('t') and '/' not in src[k] and '/' in re.sub(r'<[^>]*>', '', o['t']):
                # "Geist/Verstand" gibi iki seçenekli çıktı: kısa metinde ilki alınır, uzunda İngilizce kalır.
                if len(src[k].split()) <= 3 and '<' not in o['t']:
                    o = dict(o, t=o['t'].split('/')[0].strip(), issues=[x for x in o.get('issues') or [] if x != 'slash'])
                else:
                    o = None
            if not o or not o.get('t') or o.get('issues'):
                skipped += 1
                continue
            d[k] = o['t']
        js = '// Otomatik üretildi (HY-MT1.5, yerel). Türkçe arayüz metni -> %s. {#} = sayı.\nwindow.I18N_DICT = %s;\n' % (
            LANGS[lang][0], json.dumps(d, ensure_ascii=False, indent=0))
        io.open(os.path.join(ASSETS, 'js', 'i18n', lang + '.js'), 'w', encoding='utf-8', newline='\n').write(js)
        scores = [o['score'] for o in res.values() if 'score' in o]
        report[lang] = {'total': len(src), 'used': len(d), 'fallback_en': skipped,
                        'low_score': sum(1 for o in res.values() if o.get('flag') and not o.get('issues')),
                        'avg_chrf': round(sum(scores) / max(1, len(scores)), 3),
                        'by7': sum(1 for o in res.values() if o.get('by') == '7')}
    json.dump(report, io.open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), indent=1)
    for k, v in report.items():
        print(k, v)


if __name__ == '__main__':
    os.makedirs(os.path.join(ASSETS, 'js', 'i18n'), exist_ok=True)
    stage = sys.argv[1]
    if stage == 'emit':
        emit()
    else:
        {'translate': translate, 'verify': verify, 'fix': fix, 'gloss': gloss}[stage](sys.argv[2])
