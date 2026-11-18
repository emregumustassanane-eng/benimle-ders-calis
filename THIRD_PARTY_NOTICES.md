# Üçüncü taraf veriler ve modeller

| Kullanıldığı yer | Kaynak | Lisans |
|---|---|---|
| Günün Kelimesi (Türkçe) | TDK Güncel Türkçe Sözlük | TDK |
| Kelime oyunları (İngilizce) | Princeton WordNet 3.1 | WordNet License |
| Günün Kelimesi (de, fr, es, it, pt, nl, pl, cs, ru, uk, ar, fa, ja) — sıklık | [wordfreq](https://github.com/rspeer/wordfreq) | Apache 2.0 (kod), CC BY-SA 4.0 (veri) |
| Aynı diller — kök doğrulama (yalnızca derleme sırasında süzgeç) | [LibreOffice Hunspell sözlükleri](https://github.com/LibreOffice/dictionaries) | Sözlüğe göre GPL/LGPL/MPL |
| Uygunsuz kelime süzgeci | [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) | CC BY 4.0 |
| Günün Kelimesi (Çince deyimler ve açıklamaları) | [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua) | MIT |
| Japonca okunuşlar | [pykakasi](https://codeberg.org/miurahr/pykakasi) | GPL 3.0 (yalnızca derleme sırasında) |
| Arayüz çevirileri (de fr es it pt nl pl cs ru uk zh ja ar fa) | Tencent [HY-MT1.5](https://github.com/Tencent-Hunyuan/HY-MT) 1.8B / 7B, yerelde llama.cpp ile | Tencent HY Community License |
| Günlük satranç bulmacaları | Lichess puzzle veritabanı | CC0 |

Kelime paketleri `tools/i18n_mt/build_words.py`, çeviriler `tools/i18n_mt/pipeline.py` ile üretilir (model ve araçlar `~/hymt` altında, repoya girmez).
