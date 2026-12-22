// Desteklenen diller: dil.html (ilk açılış dil seçimi) ve js/i18n.js ortak kullanır.
const LANG_KEY = 'studyWithMe_lang_v1';
// code: [native name, locale for dates/numbers, right-to-left]
// Diğer 14 dil (de fr es it pt nl pl cs ru uk zh ja ar fa) çevirileri hazır olunca eklenecek.
var APP_LANGS = {
  tr: ['Türkçe', 'tr-TR'], en: ['English', 'en-US']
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
