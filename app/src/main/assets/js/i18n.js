// =========================================================================
// DİL DESTEĞİ (Türkçe / English)
//  - APP_LANG: APP_LANGS anahtarlarından biri. Kayıtlı seçim yoksa telefonun
//    diline bakılır (listede yoksa İngilizce).
//  - Türkçe ve İngilizce dışındaki diller js/i18n/<kod>.js sözlüğünden gelir
//    (yerelde HY-MT1.5 ile çevrildi); sözlükte olmayan metin İngilizce görünür.
//  - Uygulamanın metinleri Türkçe yazılı kalır; İngilizce modda ekrandaki
//    her metin düğümü ve placeholder/title/aria-label/alt, js/i18n_en.js
//    sözlüğünden çevrilir. Sayılar {#} ile şablonlanır ("25 dk" → "25 min").
//  - Yeni eklenen/değişen içerik MutationObserver ile anında çevrilir.
//  - Kod içinden: tr('Metin') çevrilmiş hâlini döndürür (bildirimler vb.).
//  - Dil değişince sayfa yeniden yüklenir: setAppLang('en').
// Bu dosya diğer tüm scriptlerden önce yüklenir; i18n_en.js hemen ardından.
// =========================================================================
const LANG_KEY = 'studyWithMe_lang_v1';
// code: [native name, locale for dates/numbers, right-to-left]
var APP_LANGS = {
  tr: ['Türkçe', 'tr-TR'], en: ['English', 'en-US'], de: ['Deutsch', 'de-DE'], fr: ['Français', 'fr-FR'],
  es: ['Español', 'es-ES']
};
// Çevirisi tamamlanınca eklenecek (sözlük ve kelime paketi ~/hymt/pending'de bekliyor):
// it: ['Italiano', 'it-IT'], pt: ['Português', 'pt-PT'], nl: ['Nederlands', 'nl-NL'], pl: ['Polski', 'pl-PL'],
// cs: ['Čeština', 'cs-CZ'], ru: ['Русский', 'ru-RU'], uk: ['Українська', 'uk-UA'], zh: ['中文', 'zh-CN'],
// ja: ['日本語', 'ja-JP'], ar: ['العربية', 'ar', true], fa: ['فارسی', 'fa-IR', true]
var APP_LANG = (function () {
  try { const v = localStorage.getItem(LANG_KEY); if (v && APP_LANGS[v]) return v; } catch (e) {}
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'tr']);
  for (let i = 0; i < list.length; i++) {
    const c = String(list[i] || '').toLowerCase().split('-')[0];
    if (APP_LANGS[c]) return c;
  }
  return 'en';
})();
var I18N_EN = window.I18N_EN || {};
document.documentElement.lang = APP_LANG;
// Other languages: load their dictionary right now (parser-blocking, so it is
// ready before the app scripts run).
if (APP_LANG !== 'tr' && APP_LANG !== 'en') {
  document.write('<script src="js/i18n/' + APP_LANG + '.js"><\/script>');
  document.write('<script src="js/words/' + APP_LANG + '.js"><\/script>');
}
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

const I18N_NUM = /\d+(?:[.,]\d+)*/g;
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

// Name-bearing sentences that can't be dictionary keys.
const I18N_RULES = [
  [/^(.+) seni (.+) düellosuna çağırdı$/, m => m[1] + ' challenged you to a ' + tr(m[2]) + ' duel'],
  [/^(.+) \(sen\)$/, m => m[1] + ' (you)'],
  [/^(.+) ile çalışmaya başla!$/, m => 'Start studying with ' + m[1] + '!'],
  [/^(.+) seni bekliyor…?$/, m => m[1] + ' is waiting for you…'],
  [/^(.+) çok mutlu!(.*)$/, m => m[1] + ' is so happy!' + m[2]]
];

// Translate one string (whitespace-normalised). Returns the original if unknown.
function tr(text) {
  if (APP_LANG === 'tr' || text == null) return text;
  const raw = String(text);
  const s = raw.replace(/\s+/g, ' ').trim();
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
  if (out == null) return raw;
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + out + trail;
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
