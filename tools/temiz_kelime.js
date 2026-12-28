// Kelime oyunlarından uygunsuz kelimeleri çıkarır (küfür, cinsellik, madde, alkol/tütün, ağır şiddet).
//   node tools/temiz_kelime.js           temizler
//   node tools/temiz_kelime.js --check   yalnız denetler; kalan varsa çıkış kodu 1 (HER paketten önce çalıştır)
// Kelime listeleri yeniden üretilirse (hymt/build_words.py, build_wheel.py) bu araç tekrar çalıştırılmalı.
// Cevap listesinin uzunluğu ve sırası korunur (günlük kelime takvimi kaymasın): çıkan kelimenin yerine
// listenin öbür yarısından bir kelime, çıkan çark bulmacasının yerine başka bir bulmaca konur.
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '../app/src/main/assets/js');
const CHECK = process.argv.includes('--check');

// Elle seçilmiş liste: cevaplardan, çarktan, bonuslardan ve geçerli tahminlerden çıkar.
const ELLE = {
  tr: 'içki duble cin mey anal tahrik rom sarhoş bol_ gey_ sek rakı puro bira meze şarap votka viski likör tekila konyak esrar eroin kokain afyon haşhaş sigara tütün penis vajina vajinal porno seks seksi seksüel erotik orgazm sperm sperma meni kahpe orospu fahişe ibne piç göt sik yarak yarrak amcık döl kaltak sürtük şıllık pezevenk puşt kaşar_ gavat dürzü yavşak godoş kancık oğlancı genelev kerhane zina tecavüz intihar cinayet işkence katil ceset kondom prezervatif vibratör gavur çingene zenci',
  en: 'sober snatch escort wine murder suicide drug drugs penis vagina vaginal porno porn dildo heroin cocaine opium boobs booby whore whores raped raper rapes rapist niggle_ fucks fucked fucker fuckup shits shitty bitch bitchy cunts sluts pussy faggot fagot fagots faggy beer beers vodka whisky whiskey brandy tequila cigar cigars tobacco drunk booze boozy erotic sexual sexy semen sperm orgasm orgies orgy incest rectum scrotum testes anal anus nazi nazis negro negros gypsy killer corpse torture',
  ar: 'مثلي قاتل عذاب قتيل مؤخرة تدخين دعارة بال_ راح_ عار اغتيال بول انتحار انتحر ثيل سلب مني قتل ذبح خمر نبيذ بيرة حشيش افيون جنس جنسي اغتصاب قضيب مهبل ثدي زنا لواط شرموطة عاهرة قحبة سجائر سيجارة',
  cs: 'opilý opily penis droga drogy pivko vodka whisky chlast kokain kondom víno sekt opít líh pivo rum alkohol heroin vagina sperma porno sex sexy kurva píča prdel hovno šukat vražda sebevražda mučení tabák cigareta',
  de: 'joint tabak droge drogen huren hure drink dildo mörder erotik folter sperma whisky kokain heroin viagra geil wein urin kat anal penis vagina porno sex sexy nutte nutten vodka wodka bier schnaps rum gin opium hitler nazi nazis morde mord selbstmord leiche ficken fotze arsch titten kondom orgasmus puff_',
  es: 'sexual tabaco vagina vaginal vulgar whisky condon sobrio alcohol cerveza asesino asesina tortura ginebra matanza cocaina cigarro orgasmo nazismo erotico anal droga drogas vino pene puro_ ebrio opio cruda_ birra heroina vodka tequila marihuana suicidio violador violar violacion porno sexo semen esperma tetas teta culo culos coito prostituta ramera nazi nazis borracho',
  fa: 'جنسی کشتن مخدر ترور شراب جانی الکل عذاب شکنجه سیگار مشروب معتاد ادرار اسپرم پستان الکلی قتل مقعد زنا موس_ سیخ_ تریاک هروئین کوکائین ابجو عرق_ تجاوز خودکشی قاتل سکس سکسی فاحشه واژن کاندوم',
  fr: 'bitte bittes alcool drogue drogues sexuel sexuelle sperme whisky dopage fumeur string havane meurtre suicide torture heroine cocaine cabaret nazisme violeur gay_ ale vin sexe speed penis cidre anal ivre viol gin beuh slip tueur vagin porno biere vodka rhum opium cannabis tabac cigare orgasme seins nichon nichons violer bordel capote',
  it: 'fumare fumato fumatore alcool alcol vagina eroina sperma whisky scotch sigaro sigari scroto brandy barolo glande nazista nazisti suicida suicidio nazismo cocaina orgasmo erotico liquore osteria sedurre playboy topless rum gin vino lager urina droga drogato pene sesso sessuale sexy birra vodka oppio tette tetta culo figa fica stupro omicida tortura cadavere puttana bordello',
  ja: 'さつじん きつえん あるこーる ばいしゅん じさつ まやく たばこ びーる わいん ういすきー せっくす ちんぽ まんこ ちんこ おっぱい れいぷ ごうかん へろいん こかいん',
  nl: 'sperma vagina whisky sigaar incest alcohol moorden moord dronken sigaret cocaine bondage heroine tequila orgasme topless erotiek erotisch playboy twerken roes ale penis vin_ weed wiet soa opium bier wijn wodka vodka jenever drugs porno seks sexy tieten borsten kutten hoeren zelfmoord marteling verkrachten condoom',
  pl: 'czysta pijany pijana whisky alkohol momenty seksizm alko anal rum wino piwo koka seks sexy penis wódka kokaina heroina opium papieros tytoń orgazm sperma pochwa_ porno erotyka cycki dupa kurwa kurwy morderca zabójca tortury gwałt gwałty samobójca kondom',
  pt: 'sexual alcool vagina tabaco vulgar whisky bordel maconha estupro cigarro tortura nazista orgasmo cachaca ressaca nazismo vaginal erotico cio sexo anal vinho motel penis cocaina heroina cerveja vodca vodka esperma semen porno droga drogas suicidio assassino tetas teta bunda putas puta',
  ru: 'виски водка табак минет резня пытка убийца курить героин киллер вино кат пиво секс пенис порно сперма оргазм вагина опиум кокаин сигара коньяк самогон наркотик насилие убийство суицид шлюха бордель сиськи жопа',
  uk: 'груди грудь віскі убити голий спирт тютюн повія бордо брага піхва дилер лікер пеніс вбивця курити оргазм убивця бухати сперма пиво вино горілка коньяк секс порно героїн кокаїн опіум цигарка сигара бордель',
  zh: ''
};
// Geçerli tahmin listelerinde kökten süzme (bütün Latin harfli diller).
const KOK = /^(fuck|motherf|shit(?!ak|su|ara|z)|bitch|cunt|nigg(?!l|a?rd)|whor|slut|fagg|porn[oi]?|dildo|wank|blowj|orospu|siktir|sikiş|sikik|yarra[kğ]|amcı[kğ]|kahpe|fahişe|ibne|pezeven|kurw|jeba|pierdol|chuj|cipk|pizd|šuka|zmrd|mrdk|kokot|ficke|fotze|wichs|nutte|arschl|scheiß|scheiss|neuke|kutte|hoere|putain|encul|salop|connar|connas|nique[rsz]?$|cazz|minchi|puttan|scopat|stronz|mierd|coño|follar|follad|puter|caralh|foder|fodid|bucet|porra|хуй|хуе|хуё|пизд|ебат|ебан|ебал|бляд|муда|пидор|пидар|шлюх|дроч|минет)/i;
// Hazır liste (LDNOOBW, CC BY 4.0); dosya varsa ek olarak kullanılır.
const LD = path.join(require('os').homedir(), 'hymt/words/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words-master');
// Hazır listede geçen ama o dilde sıradan olan kelimeler.
const SERBEST = { de: 'dick ass bitte kutte mufti', es: 'rape niquel', pt: 'rape niquel aranha amador', fr: 'rape', it: 'faggio fodera foderi fodero', nl: 'bekken lummel kutter', ru: 'бугор', uk: 'бугор', ja: 'いたずら' };

const rd = f => fs.readFileSync(f, 'utf8');
const list = s => (s || '').split(/\s+/).filter(w => w && !w.endsWith('_'));   // sonu _ olan: bilerek bırakıldı
const strip = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
const ldn = l => { try { return rd(path.join(LD, l)).split('\n').map(s => s.trim().toLowerCase()).filter(s => s && !/\s/.test(s)); } catch (e) { return []; } };
const LATIN = ['tr', 'en', 'cs', 'de', 'es', 'fr', 'it', 'nl', 'pl', 'pt'];
const cache = {};
function bad(lang) {
  if (cache[lang]) return cache[lang];
  const s = new Set([...list(ELLE[lang]), ...ldn(lang === 'uk' ? 'ru' : lang), ...(LATIN.includes(lang) ? ldn('en') : [])]);
  if (LATIN.includes(lang) && lang !== 'tr') for (const w of [...s]) if (lang !== 'cs' && lang !== 'pl') s.add(strip(w));
  list(SERBEST[lang]).forEach(w => s.delete(w));
  const ok = new Set(list(SERBEST[lang]));
  return cache[lang] = w => !ok.has(w) && (s.has(w) || KOK.test(w));
}

let kalan = 0; const rapor = {};
const note = (lang, kind, w) => { kalan++; ((rapor[lang] = rapor[lang] || {})[kind] = rapor[lang][kind] || []).push(w); };
function answers(lang, arr) {
  const b = bad(lang), n = arr.length;
  return arr.map((e, i) => {
    if (!b(e[0])) return e;
    note(lang, 'cevap', e[0]);
    let j = (i + (n >> 1)) % n; while (b(arr[j][0])) j = (j + 1) % n;
    return arr[j];
  });
}
const valid = (lang, s) => s.split(' ').filter(w => !bad(lang)(w) || (note(lang, 'tahmin', w), false)).join(' ');
const save = (f, s) => { if (!CHECK) fs.writeFileSync(f, s); };

// TR ve EN: const X = [...]; / new Set("...".split(" "))
for (const f of ['tdk_words.js', 'tdk_words4.js', 'tdk_words6.js', 'en_words.js']) {
  const lang = f[0] === 't' ? 'tr' : 'en', p = path.join(JS, f);
  let na = 0, nv = 0;
  const out = rd(p).split('\n').map(l => {
    let m = l.match(/^(const \w+ = )(\[\[.*\]\])(;?\s*)$/);
    if (m) { na++; return m[1] + JSON.stringify(answers(lang, JSON.parse(m[2]))) + m[3]; }
    m = l.match(/^(const \w+ = new Set\(")([^"]*)("[^]*)$/);
    if (m) { nv++; return m[1] + valid(lang, m[2]) + m[3]; }
    return l;
  }).join('\n');
  if (!na || na !== nv) throw new Error(f + ': liste biçimi tanınmadı ' + na + '/' + nv);
  save(p, out);
}
// Diğer diller ve Harf Çarkı: window.X = {...};
for (const [dir, name] of [['words', 'BG_WORDPACK'], ['wheel', 'BG_WHEEL']]) for (const f of fs.readdirSync(path.join(JS, dir))) {
  const p = path.join(JS, dir, f), s = rd(p), k = s.indexOf('window.' + name + ' = '), c = { window: {} };
  vm.runInNewContext(s, c);
  const o = c.window[name], lang = o.lang, b = bad(lang);
  if (dir === 'words') {
    for (const n in o.words) o.words[n] = answers(lang, o.words[n]);
    for (const n in o.valid) o.valid[n] = valid(lang, o.valid[n]);
  } else {
    const kirli = o.p.map(z => z[1].filter(w => b(w[0])).map(w => w[0])), n = o.p.length;
    o.p = o.p.map((z, i) => {
      if (!kirli[i].length) return z;
      kirli[i].forEach(w => note(lang, 'çark', w));
      let j = (i + (n >> 1)) % n; while (kirli[j].length) j = (j + 1) % n;
      return o.p[j];
    }).map(z => [z[0], z[1], z[2].filter(w => !b(w) || (note(lang, 'bonus', w), false))]);
  }
  save(p, s.slice(0, k) + 'window.' + name + ' = ' + JSON.stringify(o) + ';\n');
}
for (const l in rapor) for (const k in rapor[l]) console.log(l, k, rapor[l][k].length, [...new Set(rapor[l][k])].slice(0, 70).join(' '));
console.log(CHECK ? (kalan ? 'KİRLİ: ' + kalan : 'TEMİZ') : 'çıkarılan: ' + kalan);
if (CHECK && kalan) process.exit(1);
