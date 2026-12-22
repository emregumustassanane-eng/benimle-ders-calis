// Desteklenen diller: dil.html (ilk açılış dil seçimi) ve js/i18n.js ortak kullanır.
const LANG_KEY = 'studyWithMe_lang_v1';
// code: [native name, locale for dates/numbers, right-to-left]
var APP_LANGS = {
  tr: ['Türkçe', 'tr-TR'], en: ['English', 'en-US'], de: ['Deutsch', 'de-DE'], fr: ['Français', 'fr-FR'],
  es: ['Español', 'es-ES']
};
// Çevirisi bitince eklenecek:
// it: ['Italiano', 'it-IT'], pt: ['Português', 'pt-PT'], nl: ['Nederlands', 'nl-NL'],
// pl: ['Polski', 'pl-PL'], cs: ['Čeština', 'cs-CZ'], ru: ['Русский', 'ru-RU'], uk: ['Українська', 'uk-UA'],
// zh: ['中文', 'zh-CN'], ja: ['日本語', 'ja-JP'], ar: ['العربية', 'ar', true], fa: ['فارسی', 'fa-IR', true]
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
