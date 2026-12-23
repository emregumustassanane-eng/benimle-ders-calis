// Desteklenen diller: dil.html (ilk açılış dil seçimi) ve js/i18n.js ortak kullanır.
const LANG_KEY = 'studyWithMe_lang_v1';
// code: [native name, locale for dates/numbers, right-to-left]
// Diğer diller çevirileri yazıldıkça eklenir.
var APP_LANGS = {
  tr: ['Türkçe', 'tr-TR'], en: ['English', 'en-US'], es: ['Español', 'es-ES'], fr: ['Français', 'fr-FR'], de: ['Deutsch', 'de-DE'], nl: ['Nederlands', 'nl-NL'], fa: ['فارسی', 'fa-IR-u-ca-gregory-nu-latn', true], ar: ['العربية', 'ar-u-nu-latn', true], ja: ['日本語', 'ja-JP'], zh: ['简体中文', 'zh-CN'], uk: ['Українська', 'uk-UA'], ru: ['Русский', 'ru-RU'], cs: ['Čeština', 'cs-CZ'], pl: ['Polski', 'pl-PL'], pt: ['Português', 'pt-PT'], it: ['Italiano', 'it-IT']
};
function savedLang() {
  try { const v = localStorage.getItem(LANG_KEY); if (v && Object.prototype.hasOwnProperty.call(APP_LANGS, v)) return v; } catch (e) {}
  return null;
}
// Telefonun dili (listede yoksa İngilizce)
function deviceLang() {
  const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'tr']);
  for (let i = 0; i < list.length; i++) {
    const c = String(list[i] || '').toLowerCase().split('-')[0];
    if (APP_LANGS[c]) return c;
  }
  return 'en';
}
