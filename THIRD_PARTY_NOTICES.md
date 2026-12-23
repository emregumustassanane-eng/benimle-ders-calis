# Üçüncü taraf veriler ve modeller

| Kullanıldığı yer | Kaynak | Lisans |
|---|---|---|
| Günün Kelimesi (Türkçe) | TDK Güncel Türkçe Sözlük | TDK |
| Kelime oyunları (İngilizce) | Princeton WordNet 3.1 | WordNet License |
| Harf Çarkı (Türkçe, İngilizce) — sıklık | [wordfreq](https://github.com/rspeer/wordfreq) | Apache 2.0 (kod), CC BY-SA 4.0 (veri) |
| Harf Çarkı (Türkçe) — madde seçimi | [Wiktionary](https://www.wiktionary.org), [kaikki.org](https://kaikki.org) Aralık 2026 dökümü | CC BY-SA 4.0 |
| Harf Çarkı (İngilizce) — kök doğrulama (yalnızca derleme sırasında süzgeç) | [LibreOffice Hunspell sözlükleri](https://github.com/LibreOffice/dictionaries) | Sözlüğe göre GPL/LGPL/MPL |
| Kelime oyunları (Felemenkçe, Almanca, Fransızca, İspanyolca, İtalyanca, Portekizce, Lehçe, Çekçe, Rusça, Ukraynaca, Japonca, Arapça, Farsça) — madde ve anlamlar | [Wiktionary](https://www.wiktionary.org), [kaikki.org](https://kaikki.org) Aralık 2026 dökümü | CC BY-SA 4.0 |
| Kelime oyunları (İngilizce ve Türkçe dışındaki 14 dil) — sıklık | [wordfreq](https://github.com/rspeer/wordfreq) | Apache 2.0 (kod), CC BY-SA 4.0 (veri) |
| Günün Kelimesi (Türkçe) — 4 harfli geçerli tahminler | [Wiktionary](https://www.wiktionary.org), [kaikki.org](https://kaikki.org) Aralık 2026 dökümü | CC BY-SA 4.0 |
| Kelime oyunları (Çince) — deyimler ve anlamlar | [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua) | MIT |
| Kelime oyunları (Japonca) — hiragana okunuşlar (derleme sırasında) | [pykakasi](https://codeberg.org/miurahr/pykakasi) | GPL-3.0 (araç; uygulamaya girmez) |
| Kelime oyunları (diğer diller) — geçerli tahmin listesi | [LibreOffice Hunspell sözlükleri](https://github.com/LibreOffice/dictionaries) | Sözlüğe göre GPL/LGPL/MPL |
| Uygunsuz kelime süzgeci | [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) | CC BY 4.0 |
| Günlük satranç bulmacaları | Lichess puzzle veritabanı | CC0 |

Kelime paketleri `tools/i18n_mt/build_words.py`, Harf Çarkı `tools/i18n_mt/build_wheel.py` ile üretilir. Arayüz çevirileri (`js/i18n/`) makine çevirisi modeli çıktısı içermez; Claude ile yazılmıştır.
