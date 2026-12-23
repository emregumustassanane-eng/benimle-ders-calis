// =========================================================================
// DİL DESTEĞİ
//  - APP_LANG: APP_LANGS (js/langs.js) anahtarlarından biri. İlk kurulumda
//    dil.html ile seçtirilir; kayıtlı seçim yoksa telefonun diline bakılır.
//  - Türkçe ve İngilizce dışındaki diller js/i18n/<kod>.js sözlüğünden gelir
//    (elle yazıldı); sözlükte olmayan metin İngilizce görünür.
//  - Uygulamanın metinleri Türkçe yazılı kalır; İngilizce modda ekrandaki
//    her metin düğümü ve placeholder/title/aria-label/alt, js/i18n_en.js
//    sözlüğünden çevrilir. Sayılar {#} ile şablonlanır ("25 dk" → "25 min").
//  - Yeni eklenen/değişen içerik MutationObserver ile anında çevrilir.
//  - Kod içinden: tr('Metin') çevrilmiş hâlini döndürür (bildirimler vb.).
//  - Dil değişince sayfa yeniden yüklenir: setAppLang('en').
// Bu dosya langs.js'ten hemen sonra, diğerlerinden önce yüklenir; i18n_en.js hemen ardından.
// =========================================================================
var APP_LANG = savedLang() || deviceLang();
var I18N_EN = window.I18N_EN || {};
document.documentElement.lang = APP_LANG;
// Other languages: load their dictionary right now (parser-blocking, so it is
// ready before the app scripts run).
if (APP_LANG !== 'tr' && APP_LANG !== 'en') {
  document.write('<script src="js/i18n/' + APP_LANG + '.js"><\/script>');
  document.write('<script src="js/words/' + APP_LANG + '.js"><\/script>');
}
// Harf Çarkı bulmacaları (js/wheel_game.js), her dilin kendi kelimeleriyle.
document.write('<script src="js/wheel/' + APP_LANG + '.js"><\/script>');
if (APP_LANGS[APP_LANG][2]) {
  // RTL scripts: keep the layout, let every text run pick its own direction.
  document.write('<style>html[lang="' + APP_LANG + '"] body *{unicode-bidi:plaintext}</style>');
}

function setAppLang(lang) {
  if (!APP_LANGS[lang]) return;
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
  try { if (window.AndroidNotify && window.AndroidNotify.setLang) window.AndroidNotify.setLang(lang); } catch (e) {}
  location.reload();
}

// \u2060 marks a thousands space inside a number (fr, cs, pl, pt, ru, uk write 12 050); see tr().
const I18N_NUM = /\d+(?:[.,\u2060]\d+)*/g;
const I18N_THOUSANDS = /(\d)[\u00a0\u202f](?=\d{3}(?!\d))/g;
const I18N_EDGE = /^([^A-Za-zÇĞİÖŞÜçğıöşü0-9{]*)([\s\S]*?)([^A-Za-zÇĞİÖŞÜçğıöşü0-9}]*)$/;

function i18nLookup(s) {
  if (APP_LANG !== 'en' && window.I18N_DICT) {
    const r = i18nLookupIn(window.I18N_DICT, s);
    if (r != null) return r;
  }
  return i18nLookupIn(window.I18N_EN || I18N_EN, s);
}

function i18nLookupIn(dict, s) {
  if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
  if (/\d/.test(s)) {
    const nums = s.match(I18N_NUM);
    const k = s.replace(I18N_NUM, '{#}');
    if (Object.prototype.hasOwnProperty.call(dict, k) && dict[k] != null) {
      let i = 0;
      return dict[k].replace(/\{#\}/g, () => (nums[i++] != null ? nums[i - 1] : ''));
    }
  }
  return undefined;
}

// Name-bearing sentences that can't be dictionary keys: {a}, {b} = the two captured parts.
// tr: which captured parts are themselves translated.
const I18N_NAMED = [
  { re: /^(.+) seni (.+) düellosuna çağırdı$/, tr: 'b',
    en: '{a} challenged you to a {b} duel',
    nl: '{a} daagt je uit voor een duel: {b}',
    de: '{a} fordert dich zum Duell heraus: {b}',
    fr: '{a} te défie en duel : {b}',
    es: '{a} te reta a un duelo: {b}',
    it: '{a} ti sfida a duello: {b}',
    pt: '{a} desafia-te para um duelo: {b}',
    pl: '{a} wyzywa cię na pojedynek: {b}',
    cs: '{a} tě vyzývá na souboj: {b}',
    ru: '{a} вызывает тебя на дуэль: {b}',
    uk: '{a} викликає тебе на дуель: {b}',
    zh: '{a} 向你发起对决：{b}',
    ja: '{a} から対決の申し込み：{b}',
    ar: '{a} أرسل إليك مبارزة: {b}',
    fa: '{a} برایت دوئل فرستاد: {b}' },
  { re: /^(.+) \(sen\)$/, tr: '',
    en: '{a} (you)',
    nl: '{a} (jij)',
    de: '{a} (du)',
    fr: '{a} (toi)',
    es: '{a} (tú)',
    it: '{a} (tu)',
    pt: '{a} (tu)',
    pl: '{a} (ty)',
    cs: '{a} (ty)',
    ru: '{a} (ты)',
    uk: '{a} (ти)',
    zh: '{a}（你）',
    ja: '{a}（あなた）',
    ar: '{a} (أنت)',
    fa: '{a} (تو)' },
  { re: /^(.+) ile çalışmaya başla!$/, tr: '',
    en: 'Start studying with {a}!',
    nl: 'Ga studeren met {a}!',
    de: 'Lern jetzt mit {a}!',
    fr: 'Étudie avec {a} !',
    es: '¡Estudia con {a}!',
    it: 'Studia con {a}!',
    pt: 'Estuda com {a}!',
    pl: 'Ucz się z {a}!',
    cs: 'Uč se s {a}!',
    ru: 'Учись вместе с {a}!',
    uk: 'Навчайся разом із {a}!',
    zh: '和 {a} 一起学习吧！',
    ja: '{a} と一緒に勉強しよう！',
    ar: 'ادرس مع {a}!',
    fa: 'با {a} درس بخوان!' },
  { re: /^(.+) masada seni bekliyor! Zincirini kaybetmemek için hemen (\d+) dakikalık bir odak turu başlat\.$/, tr: '',
    en: '{a} is waiting for you at the desk! Start a {b}-minute focus round now to keep your streak.',
    nl: '{a} wacht op je aan het bureau! Start nu een focusronde van {b} minuten om je reeks niet te verliezen.',
    de: '{a} wartet am Schreibtisch auf dich! Starte jetzt eine Fokusrunde von {b} Minuten, damit deine Serie nicht reißt.',
    fr: '{a} t’attend au bureau ! Lance une session de {b} minutes pour ne pas perdre ta série.',
    es: '¡{a} te espera en el escritorio! Empieza ahora una ronda de {b} minutos para no perder tu racha.',
    it: '{a} ti aspetta alla scrivania! Inizia ora un round di {b} minuti per non perdere la serie.',
    pt: '{a} está à tua espera na secretária! Começa já uma ronda de {b} minutos para não perderes a sequência.',
    pl: '{a} czeka przy biurku! Zacznij teraz rundę ({b} min), aby nie stracić serii.',
    cs: '{a} čeká u stolu! Začni teď kolo ({b} min), ať nepřijdeš o sérii.',
    ru: '{a} ждёт у стола! Начни раунд на {b} мин, чтобы не потерять серию.',
    uk: '{a} чекає біля столу! Почни раунд на {b} хв, щоб не втратити серію.',
    zh: '{a} 在书桌旁等你！马上开始 {b} 分钟的专注，别让连续中断。',
    ja: '{a} が机で待ってるよ！連続を途切れさせないように、今すぐ {b} 分の集中を始めよう。',
    ar: '{a} ينتظرك على المكتب! ابدأ الآن تركيزًا لمدة {b} دقيقة كي لا ينقطع تتابعك.',
    fa: '{a} سر میز منتظرت است! همین حالا {b} دقیقه تمرکز را شروع کن تا زنجیره‌ات قطع نشود.' },
  { re: /^Bugünkü hedefin (.+)\. Minik dostun masada seni bekliyor 🐾$/, tr: 'a',
    en: 'Today\'s goal: {a}. Your little buddy is waiting at the desk 🐾',
    nl: 'Je doel voor vandaag: {a}. Je kleine maatje wacht aan het bureau 🐾',
    de: 'Dein Ziel für heute: {a}. Dein kleiner Begleiter wartet am Schreibtisch 🐾',
    fr: 'Ton objectif du jour : {a}. Ton petit compagnon t’attend au bureau 🐾',
    es: 'Tu meta de hoy: {a}. Tu pequeño compañero te espera en el escritorio 🐾',
    it: 'Il tuo obiettivo di oggi: {a}. Il tuo piccolo amico ti aspetta alla scrivania 🐾',
    pt: 'O teu objetivo de hoje: {a}. O teu amiguinho está à tua espera na secretária 🐾',
    pl: 'Twój cel na dziś: {a}. Twój mały przyjaciel czeka przy biurku 🐾',
    cs: 'Tvůj dnešní cíl: {a}. Tvůj malý kamarád čeká u stolu 🐾',
    ru: 'Твоя цель на сегодня: {a}. Твой маленький друг ждёт у стола 🐾',
    uk: 'Твоя ціль на сьогодні: {a}. Твій маленький друг чекає біля столу 🐾',
    zh: '你的今日目标：{a}。你的小伙伴在书桌旁等你 🐾',
    ja: '今日の目標：{a}。小さな仲間が机で待ってるよ 🐾',
    ar: 'هدفك اليوم: {a}. صديقك الصغير ينتظرك على المكتب 🐾',
    fa: 'هدف امروزت: {a}. دوست کوچولویت سر میز منتظر است 🐾' },
  { re: /^Bugünkü (.+) hedefine ulaştın mı\? Bir seans daha seriyi sağlamlaştırır\.$/, tr: 'a',
    en: 'Did you reach today\'s goal of {a}? One more session makes your streak stronger.',
    nl: 'Heb je je doel van vandaag ({a}) gehaald? Met nog één sessie maak je je reeks sterker.',
    de: 'Hast du dein Tagesziel ({a}) erreicht? Noch eine Sitzung stärkt deine Serie.',
    fr: 'As-tu atteint ton objectif du jour ({a}) ? Une session de plus renforce ta série.',
    es: '¿Has cumplido tu meta de hoy ({a})? Una sesión más refuerza tu racha.',
    it: 'Hai raggiunto l’obiettivo di oggi ({a})? Un’altra sessione rafforza la serie.',
    pt: 'Cumpriste o objetivo de hoje ({a})? Mais uma sessão reforça a sequência.',
    pl: 'Dzisiejszy cel ({a}) osiągnięty? Jeszcze jedna sesja wzmocni serię.',
    cs: 'Dnešní cíl ({a}) splněn? Ještě jeden blok sérii posílí.',
    ru: 'Цель на сегодня ({a}) выполнена? Ещё одна сессия укрепит серию.',
    uk: 'Ціль на сьогодні ({a}) виконано? Ще одна сесія зміцнить серію.',
    zh: '今天的目标（{a}）达到了吗？再来一轮，连续更稳。',
    ja: '今日の目標（{a}）は達成できた？あと1セッションで連続がもっと強くなるよ。',
    ar: 'هل حققت هدف اليوم ({a})؟ جلسة أخرى تقوّي التتابع.',
    fa: 'هدف امروز ({a}) را کامل کردی؟ یک جلسهٔ دیگر زنجیره را محکم‌تر می‌کند.' },
  { re: /^(.+) seni bekliyor[…!]?$/, tr: 'a',
    en: '{a} is waiting for you…',
    nl: '{a} wacht op je…',
    de: '{a} wartet auf dich…',
    fr: '{a} t’attend…',
    es: '{a} te está esperando…',
    it: '{a} ti aspetta…',
    pt: '{a} está à tua espera…',
    pl: '{a} czeka na ciebie…',
    cs: '{a} na tebe čeká…',
    ru: '{a} ждёт тебя…',
    uk: '{a} чекає на тебе…',
    zh: '{a} 在等你…',
    ja: '{a} が待ってるよ…',
    ar: '{a} ينتظرك…',
    fa: '{a} منتظر توست…' },
  { re: /^(.+) çok mutlu!(.*)$/, tr: '',
    en: '{a} is so happy!{b}',
    nl: '{a} is heel blij!{b}',
    de: '{a} ist überglücklich!{b}',
    fr: '{a} est aux anges !{b}',
    es: '¡{a} está muy feliz!{b}',
    it: '{a} è felicissimo!{b}',
    pt: '{a} está muito feliz!{b}',
    pl: '{a} jest przeszczęśliwy!{b}',
    cs: '{a} má velkou radost!{b}',
    ru: '{a} очень рад!{b}',
    uk: '{a} дуже радий!{b}',
    zh: '{a} 非常开心！{b}',
    ja: '{a} は大喜び！{b}',
    ar: '{a} سعيد جدًا! {b}',
    fa: '{a} خیلی خوشحال است! {b}' },
  { re: /^(.+) Düellosu$/, tr: 'a',
    en: '{a} Duel',
    nl: 'Duel: {a}',
    de: 'Duell: {a}',
    fr: 'Duel : {a}',
    es: 'Duelo: {a}',
    it: 'Duello: {a}',
    pt: 'Duelo: {a}',
    pl: 'Pojedynek: {a}',
    cs: 'Souboj: {a}',
    ru: 'Дуэль: {a}',
    uk: 'Дуель: {a}',
    zh: '对决：{a}',
    ja: '対決：{a}',
    ar: 'مبارزة: {a}',
    fa: 'دوئل: {a}' },
  { re: /^(.+) dürtüldü: "Hadi bir seans yapalım!"$/, tr: '',
    en: 'You nudged {a}: "Let\'s do a session!"',
    nl: 'Je hebt {a} gepord: "Zullen we een sessie doen?"',
    de: '{a} angestupst: „Komm, wir machen eine Sitzung!“',
    fr: 'Petit coup de coude à {a} : « On fait une session ? »',
    es: 'Le has dado un toque a {a}: «¿Hacemos una sesión?»',
    it: 'Hai stuzzicato {a}: "Dai, facciamo una sessione!"',
    pt: 'Deste um toque a {a}: "Vamos fazer uma sessão!"',
    pl: 'Szturchnięcie dla {a}: "Chodź, zróbmy sesję!"',
    cs: 'Šťouchnutí pro {a}: "Pojď, dáme si blok!"',
    ru: 'Толчок для {a}: "Давай проведём сессию!"',
    uk: 'Штовхан для {a}: "Проведімо сесію!"',
    zh: '你戳了戳 {a}：“来一轮吧！”',
    ja: '{a} をつつきました：「セッションしようよ！」',
    ar: 'نكزت {a}: "هيا إلى جلسة!"',
    fa: 'به {a} سقلمه زدی: "بیا یک جلسه!"' },
  { re: /^(.+) artık arkadaşın$/, tr: '',
    en: '{a} is now your friend',
    nl: '{a} is nu je vriend',
    de: '{a} ist jetzt mit dir befreundet',
    fr: '{a} et toi êtes maintenant amis',
    es: '{a} y tú ya sois amigos',
    it: '{a} ora è tuo amico',
    pt: '{a} já é teu amigo',
    pl: '{a} to teraz twój przyjaciel',
    cs: '{a} je teď tvůj přítel',
    ru: '{a} теперь твой друг',
    uk: '{a} тепер твій друг',
    zh: '{a} 现在是你的好友了',
    ja: '{a} と友だちになりました',
    ar: '{a} صديقك الآن',
    fa: '{a} حالا دوست توست' },
  { re: /^(.+) odasında çalışıyorsun$/, tr: 'a',
    en: 'You are studying in {a}',
    nl: '{a}: hier studeer je nu',
    de: '{a}: Hier lernst du gerade',
    fr: '{a} : tu étudies ici',
    es: '{a}: estás estudiando aquí',
    it: '{a}: stai studiando qui',
    pt: '{a}: estás a estudar aqui',
    pl: '{a}: tu się teraz uczysz',
    cs: '{a}: právě se učíš tady',
    ru: '{a}: ты учишься здесь',
    uk: '{a}: ти навчаєшся тут',
    zh: '{a}：你正在这里学习',
    ja: '{a}：ここで勉強中',
    ar: '{a}: أنت تدرس هنا',
    fa: '{a}: اینجا درس می‌خوانی' },
  { re: /^(.+) odasında benimle ders çalış! Kod: (.+)$/, tr: 'a',
    en: 'Study with me in {a}! Code: {b}',
    nl: 'Studeer met mij in {a}! Code: {b}',
    de: 'Lern mit mir in {a}! Code: {b}',
    fr: 'Étudie avec moi dans {a} ! Code : {b}',
    es: '¡Estudia conmigo en {a}! Código: {b}',
    it: 'Studia con me in {a}! Codice: {b}',
    pt: 'Estuda comigo em {a}! Código: {b}',
    pl: 'Ucz się ze mną w {a}! Kod: {b}',
    cs: 'Uč se se mnou v {a}! Kód: {b}',
    ru: 'Учись со мной в {a}! Код: {b}',
    uk: 'Навчайся зі мною в {a}! Код: {b}',
    zh: '来 {a} 和我一起学习！码：{b}',
    ja: '{a} でいっしょに勉強しよう！コード：{b}',
    ar: 'تعال ادرس معي في {a}! الرمز: {b}',
    fa: 'بیا در {a} با من درس بخوان! کد: {b}' },
  { re: /^Benimle ders çalış! Arkadaş kodum (.+)$/, tr: '',
    en: 'Study with me! My friend code: {a}',
    nl: 'Studeer met mij! Mijn vriendcode: {a}',
    de: 'Lern mit mir! Mein Freundescode: {a}',
    fr: 'Étudie avec moi ! Mon code ami : {a}',
    es: '¡Estudia conmigo! Mi código de amigo: {a}',
    it: 'Studia con me! Il mio codice amico: {a}',
    pt: 'Estuda comigo! O meu código de amigo: {a}',
    pl: 'Ucz się ze mną! Mój kod znajomego: {a}',
    cs: 'Uč se se mnou! Můj kód přítele: {a}',
    ru: 'Учись со мной! Мой код друга: {a}',
    uk: 'Навчайся зі мною! Мій код друга: {a}',
    zh: '和我一起学习！我的好友码：{a}',
    ja: 'いっしょに勉強しよう！フレンドコード：{a}',
    ar: 'لندرس معًا! رمز صداقتي: {a}',
    fa: 'با هم درس بخوانیم! کد دوستی من: {a}' },
  { re: /^(.+)'in Odası$/, tr: '',
    en: '{a}\'s Room',
    nl: 'Kamer van {a}',
    de: 'Raum von {a}',
    fr: 'Salle de {a}',
    es: 'Sala de {a}',
    it: 'Stanza di {a}',
    pt: 'Sala de {a}',
    pl: 'Pokój: {a}',
    cs: 'Místnost: {a}',
    ru: 'Комната: {a}',
    uk: 'Кімната: {a}',
    zh: '{a} 的房间',
    ja: '{a} の部屋',
    ar: 'غرفة {a}',
    fa: 'اتاق {a}' },
  { re: /^Çalışma Odası ([A-Z0-9]+)$/, tr: '',
    en: 'Study Room {a}',
    nl: 'Studieruimte {a}',
    de: 'Lernraum {a}',
    fr: 'Salle d’étude {a}',
    es: 'Sala de estudio {a}',
    it: 'Stanza di studio {a}',
    pt: 'Sala de estudo {a}',
    pl: 'Pokój nauki {a}',
    cs: 'Studovna {a}',
    ru: 'Учебная комната {a}',
    uk: 'Навчальна кімната {a}',
    zh: '自习室 {a}',
    ja: '自習室 {a}',
    ar: 'غرفة الدراسة {a}',
    fa: 'اتاق مطالعهٔ {a}' },
  { re: /^"?(.+): Bugün hiç çalışmadık\.\.\. 🥺 Bir seans başlatalım mı\?"?$/, tr: '',
    en: '"{a}: We haven\'t studied at all today... 🥺 Shall we start a session?"',
    nl: '"{a}: We hebben vandaag nog niet gestudeerd... 🥺 Zullen we een sessie starten?"',
    de: '„{a}: Wir haben heute noch gar nicht gelernt ... 🥺 Starten wir eine Sitzung?“',
    fr: '« {a} : On n’a pas du tout étudié aujourd’hui... 🥺 On lance une session ? »',
    es: '«{a}: Hoy no hemos estudiado nada... 🥺 ¿Empezamos una sesión?»',
    it: '"{a}: Oggi non abbiamo studiato per niente... 🥺 Iniziamo una sessione?"',
    pt: '"{a}: Hoje não estudámos nada... 🥺 Começamos uma sessão?"',
    pl: '"{a}: Dziś w ogóle się nie uczyliśmy... 🥺 Zaczniemy sesję?"',
    cs: '"{a}: Dnes jsme se vůbec neučili... 🥺 Začneme blok?"',
    ru: '"{a}: Сегодня мы совсем не учились... 🥺 Начнём сессию?"',
    uk: '"{a}: Сьогодні ми зовсім не вчилися... 🥺 Почнемо сесію?"',
    zh: '"{a}：今天我们一点都没学……🥺 开始一轮吧？"',
    ja: '"{a}：今日はぜんぜん勉強してないね…🥺 セッションを始めない？"',
    ar: '"{a}: لم ندرس شيئًا اليوم… 🥺 هل نبدأ جلسة؟"',
    fa: '"{a}: امروز اصلاً درس نخواندیم… 🥺 یک جلسه شروع کنیم؟"' },
  { re: /^Bir üstteki (.+) ile arandaki fark:$/, tr: '',
    en: 'Gap to {a} above you:',
    nl: 'Verschil met {a} boven je:',
    de: 'Abstand zu {a} über dir:',
    fr: 'Écart avec {a}, juste devant toi :',
    es: 'Diferencia con {a}, justo por delante:',
    it: 'Distacco da {a}, subito davanti a te:',
    pt: 'Diferença para {a}, mesmo à tua frente:',
    pl: 'Różnica do {a}, tuż przed tobą:',
    cs: 'Rozdíl k {a}, hned před tebou:',
    ru: 'Разрыв с {a}, прямо перед тобой:',
    uk: 'Розрив із {a}, просто перед тобою:',
    zh: '与排在你前面的 {a} 的差距：',
    ja: '1つ上の {a} との差：',
    ar: 'الفارق مع {a} الذي يسبقك:',
    fa: 'فاصله با {a} که جلوی توست:' },
  { re: /^🍀 Bugün (.+) günü!$/, tr: '',
    en: '🍀 Today is the day: {a}!',
    nl: '🍀 Vandaag is het zover: {a}!',
    de: '🍀 Heute ist es so weit: {a}!',
    fr: '🍀 C’est le grand jour : {a} !',
    es: '🍀 ¡Hoy es el día: {a}!',
    it: '🍀 È il gran giorno: {a}!',
    pt: '🍀 É o grande dia: {a}!',
    pl: '🍀 To dziś wielki dzień: {a}!',
    cs: '🍀 Dnes je velký den: {a}!',
    ru: '🍀 Сегодня важный день: {a}!',
    uk: '🍀 Сьогодні важливий день: {a}!',
    zh: '🍀 今天就是大日子：{a}！',
    ja: '🍀 いよいよ当日：{a}！',
    ar: '🍀 جاء اليوم الكبير: {a}!',
    fa: '🍀 روز بزرگ رسید: {a}!' },
  { re: /^⏳ Yarın (.+)!$/, tr: '',
    en: '⏳ Tomorrow: {a}!',
    nl: '⏳ Morgen: {a}!',
    de: '⏳ Morgen: {a}!',
    fr: '⏳ Demain : {a} !',
    es: '⏳ ¡Mañana: {a}!',
    it: '⏳ Domani: {a}!',
    pt: '⏳ Amanhã: {a}!',
    pl: '⏳ Jutro: {a}!',
    cs: '⏳ Zítra: {a}!',
    ru: '⏳ Завтра: {a}!',
    uk: '⏳ Завтра: {a}!',
    zh: '⏳ 明天：{a}！',
    ja: '⏳ 明日：{a}！',
    ar: '⏳ غدًا: {a}!',
    fa: '⏳ فردا: {a}!' },
  { re: /^🎯 (.+)'ye (\d+) gün kaldı$/, tr: '',
    en: '🎯 {a}: {b} days left',
    nl: '🎯 {a}: nog {b} dagen',
    de: '🎯 {a}: noch {b} Tage',
    fr: '🎯 {a} : plus que {b} jours',
    es: '🎯 {a}: quedan {b} días',
    it: '🎯 {a}: mancano {b} giorni',
    pt: '🎯 {a}: faltam {b} dias',
    pl: '🎯 {a}: zostało dni: {b}',
    cs: '🎯 {a}: zbývá {b} dní',
    ru: '🎯 {a}: осталось {b} дн.',
    uk: '🎯 {a}: лишилося {b} дн.',
    zh: '🎯 {a}：还剩 {b} 天',
    ja: '🎯 {a}：残り {b} 日',
    ar: '🎯 {a}: بقي {b} يوم',
    fa: '🎯 {a}: {b} روز مانده' },
  { re: /^📚 (.+)'ye (\d+) gün$/, tr: '',
    en: '📚 {a}: {b} days to go',
    nl: '📚 {a}: nog {b} dagen',
    de: '📚 {a}: noch {b} Tage',
    fr: '📚 {a} : J-{b}',
    es: '📚 {a}: faltan {b} días',
    it: '📚 {a}: tra {b} giorni',
    pt: '📚 {a}: daqui a {b} dias',
    pl: '📚 {a}: za {b} dni',
    cs: '📚 {a}: za {b} dní',
    ru: '📚 {a}: через {b} дн.',
    uk: '📚 {a}: через {b} дн.',
    zh: '📚 {a}：{b} 天后',
    ja: '📚 {a}：{b} 日後',
    ar: '📚 {a}: بعد {b} يوم',
    fa: '📚 {a}: {b} روز دیگر' },
  { re: /^(.+) Seni Çok Özledi!$/, tr: '',
    en: '{a} misses you a lot!',
    nl: '{a} mist je heel erg!',
    de: '{a} vermisst dich sehr!',
    fr: 'Tu manques beaucoup à {a} !',
    es: '¡{a} te echa mucho de menos!',
    it: '{a} sente tanto la tua mancanza!',
    pt: '{a} tem muitas saudades tuas!',
    pl: '{a} bardzo za tobą tęskni!',
    cs: '{a}: moc se mu po tobě stýská!',
    ru: '{a} очень скучает по тебе!',
    uk: '{a} дуже сумує за тобою!',
    zh: '{a} 非常想你！',
    ja: '{a} がとても会いたがっています！',
    ar: '{a} يشتاق إليك كثيرًا!',
    fa: '{a} خیلی دلش برایت تنگ شده!' },
  { re: /^(.+) afiyetle yedi 🍎$/, tr: '',
    en: '{a} enjoyed the meal 🍎',
    nl: '{a} heeft lekker gegeten 🍎',
    de: '{a} hat es sich schmecken lassen 🍎',
    fr: '{a} s’est régalé 🍎',
    es: 'A {a} le ha encantado la comida 🍎',
    it: '{a} ha mangiato di gusto 🍎',
    pt: '{a} comeu com gosto 🍎',
    pl: '{a} je ze smakiem 🍎',
    cs: '{a} si pochutnává 🍎',
    ru: '{a} ест с аппетитом 🍎',
    uk: '{a} їсть з апетитом 🍎',
    zh: '{a} 吃得很香 🍎',
    ja: '{a} はもりもり食べた 🍎',
    ar: '{a} أكل بشهية 🍎',
    fa: '{a} با اشتها غذا خورد 🍎' },
  { re: /^(.+) oyuna bayıldı 🧶$/, tr: '',
    en: '{a} loved playing 🧶',
    nl: '{a} vond het spelen geweldig 🧶',
    de: '{a} fand das Spielen toll 🧶',
    fr: '{a} a adoré jouer 🧶',
    es: 'A {a} le ha encantado jugar 🧶',
    it: '{a} si è divertito tantissimo 🧶',
    pt: '{a} adorou brincar 🧶',
    pl: '{a} świetnie się bawi 🧶',
    cs: '{a} si skvěle pohrál 🧶',
    ru: '{a} отлично играет 🧶',
    uk: '{a} чудово грається 🧶',
    zh: '{a} 玩得很开心 🧶',
    ja: '{a} はたくさん遊んだ 🧶',
    ar: '{a} لعب كثيرًا 🧶',
    fa: '{a} کلی بازی کرد 🧶' },
  { re: /^(.+) yeni bir numara öğrendi 🎓$/, tr: '',
    en: '{a} learned a new trick 🎓',
    nl: '{a} heeft een nieuw kunstje geleerd 🎓',
    de: '{a} hat einen neuen Trick gelernt 🎓',
    fr: '{a} a appris un nouveau tour 🎓',
    es: '{a} ha aprendido un truco nuevo 🎓',
    it: '{a} ha imparato un nuovo trucco 🎓',
    pt: '{a} aprendeu um truque novo 🎓',
    pl: '{a} zna nową sztuczkę 🎓',
    cs: '{a} umí nový trik 🎓',
    ru: '{a} знает новый трюк 🎓',
    uk: '{a} знає новий трюк 🎓',
    zh: '{a} 学会了新把戏 🎓',
    ja: '{a} は新しい芸を覚えた 🎓',
    ar: '{a} تعلّم حركة جديدة 🎓',
    fa: '{a} یک شیرین‌کاری تازه یاد گرفت 🎓' },
  { re: /^(.+) mırıl mırıl sevildi 🤗$/, tr: '',
    en: '{a} loved the cuddles 🤗',
    nl: '{a} is geaaid en spint tevreden 🤗',
    de: '{a} wurde gestreichelt und schnurrt 🤗',
    fr: '{a} a adoré les caresses 🤗',
    es: 'A {a} le han encantado los mimos 🤗',
    it: '{a} si gode le tue coccole 🤗',
    pt: '{a} adorou os teus mimos 🤗',
    pl: '{a} uwielbia twoje pieszczoty 🤗',
    cs: '{a} miluje tvoje mazlení 🤗',
    ru: '{a} обожает твою ласку 🤗',
    uk: '{a} обожнює твою ласку 🤗',
    zh: '{a} 很喜欢你的抚摸 🤗',
    ja: '{a} はなでなでが大好き 🤗',
    ar: '{a} أحب مداعبتك 🤗',
    fa: '{a} ناز کردنت را خیلی دوست داشت 🤗' },
  { re: /^(.+) çok mutlu oldu$/, tr: '',
    en: '{a} was very happy',
    nl: '{a} was heel blij',
    de: '{a} hat sich sehr gefreut',
    fr: '{a} est ravi',
    es: '{a} se ha puesto muy feliz',
    it: '{a} è felicissimo',
    pt: '{a} ficou muito feliz',
    pl: '{a} jest przeszczęśliwy',
    cs: '{a} má velkou radost',
    ru: '{a} очень рад',
    uk: '{a} дуже радий',
    zh: '{a} 非常开心',
    ja: '{a} は大喜び',
    ar: '{a} سعيد جدًا',
    fa: '{a} خیلی خوشحال است' },
  { re: /^“(.+)” bulunamadı$/, tr: '',
    en: '“{a}” not found',
    nl: '“{a}” niet gevonden',
    de: '„{a}“ nicht gefunden',
    fr: '« {a} » introuvable',
    es: 'No se ha encontrado «{a}»',
    it: '“{a}” non trovato',
    pt: '“{a}” não encontrado',
    pl: '„{a}” nie znaleziono',
    cs: '„{a}“ nenalezeno',
    ru: '«{a}» не найдено',
    uk: '«{a}» не знайдено',
    zh: '未找到“{a}”',
    ja: '「{a}」が見つかりません',
    ar: '"{a}" غير موجود',
    fa: '«{a}» پیدا نشد' },
  { re: /^(.+) skini: (.+)$/, tr: 'ab',
    en: '{a} costume: {b}',
    nl: '{a}, kostuum: {b}',
    de: '{a}, Kostüm: {b}',
    fr: '{a}, costume : {b}',
    es: '{a}, disfraz: {b}',
    it: '{a}, costume: {b}',
    pt: '{a}, fato: {b}',
    pl: '{a}, strój: {b}',
    cs: '{a}, kostým: {b}',
    ru: '{a}, костюм: {b}',
    uk: '{a}, костюм: {b}',
    zh: '{a}，服装：{b}',
    ja: '{a}、衣装：{b}',
    ar: '{a}، الزي: {b}',
    fa: '{a}، لباس: {b}' },
  { re: /^(.+) cinsi: (.+)$/, tr: 'ab',
    en: '{a} breed: {b}',
    nl: '{a}, ras: {b}',
    de: '{a}, Rasse: {b}',
    fr: '{a}, race : {b}',
    es: '{a}, raza: {b}',
    it: '{a}, razza: {b}',
    pt: '{a}, raça: {b}',
    pl: '{a}, rasa: {b}',
    cs: '{a}, plemeno: {b}',
    ru: '{a}, порода: {b}',
    uk: '{a}, порода: {b}',
    zh: '{a}，品种：{b}',
    ja: '{a}、種類：{b}',
    ar: '{a}، السلالة: {b}',
    fa: '{a}، نژاد: {b}' }
];
const I18N_RULES = I18N_NAMED.map(n => [n.re, m => {
  const a = n.tr.includes('a') ? tr(m[1]) : m[1], b = m[2] == null ? '' : (n.tr.includes('b') ? tr(m[2]) : m[2]);
  return (n[APP_LANG] || n.en).replace(/\{([ab])\}/g, (x, k) => k === 'a' ? a : b);
}]);

// Text built from known pieces: "A • B", "Label: value", "Label (3)".
function i18nPieces(s) {
  if (s.includes(' • ')) {
    const p = s.split(' • '), q = p.map(tr);
    if (q.some((x, i) => x !== p[i])) return q.join(' • ');
  }
  let m = s.match(/^(.+?:) (.+)$/);
  if (m && tr(m[1]) !== m[1]) return tr(m[1]) + ' ' + tr(m[2]);
  m = s.match(/^(.+) (\([^()]+\))$/);
  if (m) { const a = tr(m[1]), b = tr(m[2]); if (a !== m[1] || b !== m[2]) return a + ' ' + b; }
  return null;
}

// Translate one string (whitespace-normalised). Returns the original if unknown.
function tr(text) {
  if (APP_LANG === 'tr' || text == null) return text;
  const raw = String(text);
  const s = raw.replace(I18N_THOUSANDS, '$1\u2060').replace(/\s+/g, ' ').trim();
  if (!s || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return raw;
  let out = i18nLookup(s);
  if (out == null) {
    // Try without leading/trailing emoji and punctuation
    const m = s.match(I18N_EDGE);
    if (m && m[2] && m[2] !== s) {
      const c = i18nLookup(m[2]);
      if (c != null) out = m[1] + c + m[3];
    }
  }
  if (out == null) {
    for (let i = 0; i < I18N_RULES.length && out == null; i++) {
      const m = s.match(I18N_RULES[i][0]);
      if (m) out = I18N_RULES[i][1](m);
    }
  }
  if (out == null) out = i18nPieces(s);
  if (out == null) return raw;
  // A piece that starts with punctuation hugs the word before it (French keeps its space before : ; ! ?).
  const lead = /^[.,:;!?»]/.test(out) ? (APP_LANG === 'fr' && !/^[.,]/.test(out) ? '\u00a0' : '') : raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return (lead + out + trail).replace(/\u2060/g, '\u00a0');
}

// ---------------------------------------------------------------- DOM
const I18N_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const I18N_SKIP = { SCRIPT: 1, STYLE: 1, CANVAS: 1 };

function i18nText(node) {
  const p = node.parentNode;
  if (!p || I18N_SKIP[p.nodeName] || (p.closest && p.closest('[data-no-i18n]'))) return;
  const v = node.nodeValue;
  if (!v || v.length > 600 || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v)) return;
  const t = tr(v);
  if (t !== v) node.nodeValue = t;
}

function i18nAttrs(el) {
  for (let i = 0; i < I18N_ATTRS.length; i++) {
    const a = I18N_ATTRS[i];
    const v = el.getAttribute && el.getAttribute(a);
    if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); }
  }
}

function i18nWalk(root) {
  if (!root) return;
  if (root.nodeType === 3) { i18nText(root); return; }
  if (root.nodeType !== 1 || I18N_SKIP[root.nodeName] || root.hasAttribute('data-no-i18n')) return;
  i18nAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.nodeType === 1 && (I18N_SKIP[n.nodeName] || n.hasAttribute('data-no-i18n'))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) i18nText(n); else i18nAttrs(n);
  }
}

function i18nStart() {
  if (APP_LANG === 'tr') return;
  i18nWalk(document.body);
  document.title = tr(document.title);
  new MutationObserver(muts => {
    for (let i = 0; i < muts.length; i++) {
      const m = muts[i];
      if (m.type === 'childList') { for (let j = 0; j < m.addedNodes.length; j++) i18nWalk(m.addedNodes[j]); }
      else if (m.type === 'characterData') i18nText(m.target);
      else if (m.type === 'attributes') i18nAttrs(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
}

// Native notifications: titles/bodies are built in JS, translate on the way out.
function i18nWrapBridge() {
  const raw = window.AndroidNotify;
  if (!raw || raw.__i18n) return;
  try { if (raw.setLang) raw.setLang(APP_LANG); } catch (e) {}
  if (APP_LANG === 'tr') return;
  const call = (fn, args) => { try { return raw[fn].apply(raw, args); } catch (e) { return undefined; } };
  const wrapped = {
    __i18n: true,
    notifyNow: (t, b) => call('notifyNow', [tr(t), tr(b)]),
    scheduleAt: (id, ms, t, b) => call('scheduleAt', [id, ms, tr(t), tr(b)]),
    cancel: id => call('cancel', [id]),
    setDailyReminders: j => call('setDailyReminders', [j]),
    hasPermission: () => call('hasPermission', []),
    requestPermission: () => call('requestPermission', []),
    setAlarmEnabled: on => call('setAlarmEnabled', [on]),
    setLang: l => call('setLang', [l]),
    dndSupported: () => call('dndSupported', []),
    hasDndAccess: () => call('hasDndAccess', []),
    openDndSettings: () => call('openDndSettings', []),
    setFocusDnd: on => call('setFocusDnd', [on])
  };
  try { window.AndroidNotify = wrapped; } catch (e) {}
}
i18nWrapBridge();

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', i18nStart);
else i18nStart();

// Ayarlar'daki dil seçimi
document.addEventListener('DOMContentLoaded', () => {
  const sel = document.getElementById('langSelect');
  if (!sel) return;
  sel.innerHTML = Object.keys(APP_LANGS).map(c => '<option value="' + c + '"' + (c === APP_LANG ? ' selected' : '') + '>' + APP_LANGS[c][0] + '</option>').join('');
});

// Tarih ve sayı biçimleri seçilen dilde olsun (kod 'tr-TR' istese bile)
if (APP_LANG !== 'tr') {
  const target = APP_LANGS[APP_LANG][1];
  const swap = loc => (loc === 'tr-TR' || loc === 'tr') ? target : loc;
  [[Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleTimeString'], [Date.prototype, 'toLocaleString'], [Number.prototype, 'toLocaleString']].forEach(([proto, fn]) => {
    const raw = proto[fn];
    proto[fn] = function (loc, opts) { return raw.call(this, swap(loc), opts); };
  });
}
