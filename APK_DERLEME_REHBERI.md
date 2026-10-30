# Benimle Ders Çalış — Android Yatay Ekran (Landscape) Uygulaması & APK Projesi

Bu paket, **Benimle Ders Çalış** uygulamasının tüm görselleri (Pixel Art 6 kare PNG animasyon motoru, 2D mod, 10 çalışma tekniği, uygunluk testi ve 5 mola mini-oyunu) gömülü (`app/src/main/assets/index.html`) tam Android Studio projesini içerir.

## Yöntem 1: Telefona Anında Kurulum (WebAPK / Tam Ekran Yatay Mod)
`app/src/main/assets/index.html` dosyasını telefonunuzda Chrome ile açıp sağ üst menüden **"Ana ekrana ekle"** seçeneğine dokunduğunuzda uygulama tam ekran yatay (Landscape) modda yerel bir uygulama gibi çalışır.

## Yöntem 2: Android Studio veya Gradle ile `.apk` Derleme
1. Bu klasörü Android Studio ile açın ve **Build > Build Bundle(s) / APK(s) > Build APK(s)** seçeneğine tıklayın.
2. Veya terminalde `gradle assembleDebug` komutunu çalıştırın. Çıktı `app/build/outputs/apk/debug/app-debug.apk` konumunda oluşturulacaktır.
3. Bilgisayarınızda Android Studio yoksa projeyi GitHub'a yükleyerek içindeki hazır `.github/workflows/build-apk.yml` iş akışı ile bulutta otomatik `.apk` çıktısı alabilirsiniz.
