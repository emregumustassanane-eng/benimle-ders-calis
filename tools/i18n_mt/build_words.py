"""Günün Kelimesi için dil paketleri: js/words/<kod>.js (window.BG_WORDPACK).

Cevaplar: wordfreq sıklık sırası + Hunspell sözlüğünde kök hâliyle geçen kelimeler
(özel ad ve çekimli biçim elenir) + LDNOOBW uygunsuz kelime listesi dışı.
Geçerli tahminler: wordfreq'in geniş listesi + Hunspell kökleri.
Japonca: hiragana okunuş (pykakasi), anlam = yazılışı. Çince: 4 karakterli
deyimler (chinese-xinhua, MIT), anlam = açıklama.
"""
import io, json, os, re, unicodedata
from wordfreq import top_n_list, zipf_frequency

HERE = os.path.dirname(os.path.abspath(__file__))
W = os.path.join(HERE, 'words')
OUT = r'C:\Users\ASUS\Desktop\benimle_ders_calis_proje\app\src\main\assets\js\words'
os.makedirs(OUT, exist_ok=True)
N_ANSWERS = 1200

LAT_STRIP = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


def keep_n(chars):
    """Strip all accents except the given letters (e.g. ñ)."""
    def f(s):
        out = []
        for c in s:
            out.append(c if c in chars else LAT_STRIP(c))
        return ''.join(out)
    return f


AR_TASHKEEL = re.compile('[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]')


def norm_ar(s):
    s = AR_TASHKEEL.sub('', s)
    return s.translate(str.maketrans({'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي'}))


def norm_fa(s):
    s = AR_TASHKEEL.sub('', s)
    return s.translate(str.maketrans({'ي': 'ی', 'ك': 'ک', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ة': 'ه', 'ى': 'ی', 'ۀ': 'ه'}))


L = {
    'de': dict(dic='de_DE_frami.dic', enc='latin-1', lens=[5, 6], locale='de-DE', caps=True,
               norm=lambda s: s, bad='de',
               keys=['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', '+YXCVBNM-']),
    'fr': dict(dic='fr.dic', lens=[5, 6], locale='fr-FR', norm=LAT_STRIP, bad='fr',
               keys=['AZERTYUIOP', 'QSDFGHJKLM', '+WXCVBN-']),
    'es': dict(dic='es_ES.dic', lens=[5, 6], locale='es-ES', norm=keep_n('ñÑ'), bad='es',
               keys=['QWERTYUIOP', 'ASDFGHJKLÑ', '+ZXCVBNM-']),
    'it': dict(dic='it_IT.dic', lens=[5, 6], locale='it-IT', norm=LAT_STRIP, bad='it',
               keys=['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM-']),
    'pt': dict(dic='pt_PT.dic', lens=[5, 6], locale='pt-PT', norm=LAT_STRIP, bad='pt',
               keys=['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM-']),
    'nl': dict(dic='nl_NL.dic', lens=[5, 6], locale='nl-NL', norm=LAT_STRIP, bad='nl',
               keys=['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM-']),
    'pl': dict(dic='pl_PL.dic', enc='iso-8859-2', lens=[5, 6], locale='pl-PL', norm=lambda s: s, bad='pl',
               keys=['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', '+ĄĆĘŁŃÓŚŹŻ-']),
    'cs': dict(dic='cs_CZ.dic', lens=[5, 6], locale='cs-CZ', norm=lambda s: s, bad='cs',
               keys=['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM', 'ÁČĎÉĚÍŇÓ', '+ŘŠŤÚŮÝŽ-']),
    'ru': dict(dic='ru_RU.dic', lens=[5, 6], locale='ru-RU', norm=lambda s: s.replace('ё', 'е').replace('Ё', 'Е'), bad='ru',
               keys=['ЙЦУКЕНГШЩЗХ', 'ФЫВАПРОЛДЖЭ', '+ЯЧСМИТЬБЮЪ-']),
    'uk': dict(dic='uk_UA.dic', lens=[5, 6], locale='uk-UA', norm=lambda s: s, bad='ru',
               keys=['ЙЦУКЕНГШЩЗХЇ', 'ФІВАПРОЛДЖЄ', '+ЯЧСМИТЬБЮҐ-']),
    'ar': dict(dic='ar.dic', lens=[4, 5], locale='ar', norm=norm_ar, bad='ar', rtl=True,
               keys=['ضصثقفغعهخحج', 'شسيبلاتنمكط', '+ئءؤرةوزظدذ-']),
    'fa': dict(dic=None, lens=[4, 5], locale='fa-IR', norm=norm_fa, bad='fa', rtl=True,
               keys=['ضصثقفغعهخحجچ', 'شسیبلاتنمکگ', '+ظطزرذدپوژئ-']),
}


EXTRA_BAD = set('''porno porn sexy sesso nazi nazis hitler merda cazzo culo troia puta putas puto mierda carajo cojon coño joder pinche
prout putain merde salope connard bite chier kurwa chuje pizda debil debile jebać dupek gówno scheisse arsch fotze ficken wichser
moslem neger kanake zigeuner hoer kanker lul kut neuken teef porra caralho foder buceta merdao kokot píča kurva sračka
сука суки блядь хуй хуйня пизда жопа говно мудак ебать срака лайно курва дупа сраний'''.split())


def bad_words(code):
    p = os.path.join(W, 'List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words-master', code)
    if not os.path.exists(p):
        return set(EXTRA_BAD)
    return {l.strip().lower() for l in io.open(p, encoding='utf-8') if l.strip()} | EXTRA_BAD


def dic_stems(name, enc):
    if not name:
        return None
    stems = set()
    for i, line in enumerate(io.open(os.path.join(W, name), encoding=enc or 'utf-8', errors='ignore')):
        if i == 0 or line.startswith('#'):
            continue
        w = re.split(r'[/\t ]', line.strip(), 1)[0]
        if w:
            stems.add(w)
    return stems


_CAP = None


def cap_names(exclude=None):
    """Words that dictionaries list only Capitalised (proper names, places)."""
    out = set()
    for name, enc in [('en_US.dic', None), ('fr.dic', None), ('es_ES.dic', None), ('it_IT.dic', None), ('nl_NL.dic', None),
                      ('pt_PT.dic', None), ('pl_PL.dic', 'iso-8859-2'), ('cs_CZ.dic', None), ('de_DE_frami.dic', 'latin-1')]:
        if name == exclude:
            continue
        st = dic_stems(name, enc)
        low = {x for x in st if x == x.lower()}
        for x in st:
            if len(x) > 1 and x[0].isupper() and x[1:] == x[1:].lower() and x.lower() not in low:
                out.add(x.lower())
    return out


def keys_rows(spec):
    rows = []
    for r in spec:
        row = []
        for ch in r:
            row.append('ENTER' if ch == '+' else ('DEL' if ch == '-' else ch))
        rows.append(row)
    return rows


def build_alpha(code, c):
    norm = c['norm']
    alpha = {ch for r in c['keys'] for ch in r if ch not in '+-'}
    lower_alpha = {ch.lower() for ch in alpha} | alpha
    stems = dic_stems(c['dic'], c.get('enc'))
    if stems is not None:
        if c.get('caps'):
            lemma = {s for s in stems}  # German nouns are capitalised
        else:
            lemma = {s for s in stems if s == s.lower()}
    bad = bad_words(c['bad'])
    names = cap_names(exclude=c['dic']) if code not in ('ru', 'uk', 'ar', 'fa') else set()
    if stems is not None and not c.get('caps'):
        # A lowercase entry that also exists Capitalised is usually a name.
        names |= {x.lower() for x in stems if x[:1].isupper() and x.lower() in lemma}
    freq = top_n_list(code, 400000, wordlist='best')
    words, valid = {}, {}
    for n in c['lens']:
        words[n], valid[n] = [], set()
    seen = set()
    for rank, w in enumerate(freq):
        if "'" in w or '-' in w or '\u200c' in w or 'ß' in w:
            continue
        if code == 'de' and stems is not None:
            ok_lemma = w in lemma or w.capitalize() in lemma
            is_noun = w.capitalize() in lemma and w not in lemma
        else:
            ok_lemma = stems is None or w in lemma
        nw = norm(w).lower()
        if not nw or any(ch not in lower_alpha for ch in nw):
            continue
        n = len(nw)
        if n not in words:
            continue
        valid[n].add(nw)
        if nw in seen or not ok_lemma or w in bad or nw in bad or w in names or rank < 400:
            continue
        if stems is None and zipf_frequency(w, code) < 3.0:
            continue
        if len(words[n]) < N_ANSWERS:
            seen.add(nw)
            words[n].append([nw, ''])
    # Dictionary stems also count as valid guesses.
    if stems is not None:
        for s in stems:
            if "'" in s or '-' in s or 'ß' in s:
                continue
            nw = norm(s).lower()
            if len(nw) in valid and all(ch in lower_alpha for ch in nw):
                valid[len(nw)].add(nw)
    return words, valid


# ---------------------------------------------------------------- Japanese
JA_KEYS = [list('あかさたなはまやらわ'), list('いきしちにひみゆりを'), list('うくすつぬふむよるん'),
           list('えけせてねへめれー') + ['MOD'], ['ENTER'] + list('おこそとのほもろ') + ['DEL']]
JA_MOD = {'か': 'が', 'き': 'ぎ', 'く': 'ぐ', 'け': 'げ', 'こ': 'ご', 'さ': 'ざ', 'し': 'じ', 'す': 'ず', 'せ': 'ぜ', 'そ': 'ぞ',
          'た': 'だ', 'ち': 'ぢ', 'つ': 'っづ', 'て': 'で', 'と': 'ど', 'は': 'ばぱ', 'ひ': 'びぴ', 'ふ': 'ぶぷ', 'へ': 'べぺ', 'ほ': 'ぼぽ',
          'や': 'ゃ', 'ゆ': 'ゅ', 'よ': 'ょ', 'あ': 'ぁ', 'い': 'ぃ', 'う': 'ぅ', 'え': 'ぇ', 'お': 'ぉ'}


def build_ja():
    import pykakasi
    kks = pykakasi.kakasi()
    allowed = set(''.join(r for row in JA_KEYS for r in row if len(r) == 1)) | set(''.join(JA_MOD.values()))
    bad = bad_words('ja')
    words = {4: [], 5: []}; valid = {4: set(), 5: set()}; seen = set()
    for rank, w in enumerate(top_n_list('ja', 120000, wordlist='best')):
        if not re.fullmatch(r'[\u3040-\u30ff\u4e00-\u9fffー]+', w):
            continue
        hira = ''.join(x['hira'] for x in kks.convert(w))
        if len(hira) not in words or any(ch not in allowed for ch in hira):
            continue
        valid[len(hira)].add(hira)
        has_kanji_kata = re.search(r'[\u4e00-\u9fff\u30a0-\u30ff]', w)
        if hira in seen or not has_kanji_kata or w in bad or rank > 40000:
            continue
        if len(words[len(hira)]) < N_ANSWERS:
            seen.add(hira); words[len(hira)].append([hira, w])
    return words, valid


# ---------------------------------------------------------------- Chinese
def build_zh():
    data = json.load(io.open(os.path.join(W, 'idiom.json'), encoding='utf-8'))
    idioms = {}
    for d in data:
        w = d.get('word', '')
        if len(w) == 4 and re.fullmatch(r'[\u4e00-\u9fff]{4}', w):
            ex = re.sub(r'\s+', '', d.get('explanation', ''))[:70]
            idioms[w] = ex
    rank = {w: i for i, w in enumerate(top_n_list('zh', 400000, wordlist='best'))}
    ranked = sorted((w for w in idioms if w in rank), key=lambda w: rank[w])
    answers = [[w, idioms[w]] for w in ranked][:N_ANSWERS]
    return {4: answers}, {4: set(idioms)}


def write(code, words, valid, extra):
    pack = dict(lang=code, lens=sorted(words), words={str(n): words[n] for n in words},
                valid={str(n): ' '.join(sorted(valid[n] | {w for w, _ in words[n]})) for n in words})
    pack.update(extra)
    js = ('// Otomatik üretildi (hymt/build_words.py). Kaynaklar: wordfreq (CC BY-SA 4.0), LibreOffice Hunspell sözlükleri,\n'
          '// LDNOOBW (CC BY 4.0), chinese-xinhua (MIT), pykakasi.\nwindow.BG_WORDPACK = ' + json.dumps(pack, ensure_ascii=False, separators=(',', ':')) + ';\n')
    io.open(os.path.join(OUT, code + '.js'), 'w', encoding='utf-8', newline='\n').write(js)
    print(code, {n: (len(words[n]), len(valid[n])) for n in words}, '%d KB' % (len(js.encode()) // 1024),
          'örnek:', ' '.join(w for w, _ in words[sorted(words)[0]][:8]), flush=True)


if __name__ == '__main__':
    import sys
    only = sys.argv[1:] or list(L) + ['ja', 'zh']
    for code in only:
        if code == 'ja':
            w, v = build_ja()
            write('ja', w, v, dict(locale='ja-JP', keys=JA_KEYS, mod=JA_MOD, meaningLabel='漢字'))
        elif code == 'zh':
            w, v = build_zh()
            write('zh', w, v, dict(locale='zh-CN', input='ime'))
        else:
            c = L[code]
            w, v = build_alpha(code, c)
            write(code, w, v, dict(locale=c['locale'], keys=keys_rows(c['keys']), rtl=bool(c.get('rtl'))))
