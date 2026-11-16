"""Android varlıklarından web sürümünü web_dist/ içine üretir.

app/src/main/assets ile web/ içindeki eklere (favicon, paylaşım görseli, vercel.json)
dokunmadan kopyalar ve index.html'e yalnızca web'e özgü etiketleri ekler. APK etkilenmez.
web_dist/ yalnızca yayımlanacak dosyaları içerdiği için imza anahtarı yüklenmez.

Kullanım: python tools/build_web.py [site_adresi]
Yayımlama: web_dist klasöründe `vercel deploy --prod --yes`
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'app', 'src', 'main', 'assets')
EXTRAS = os.path.join(ROOT, 'web')
DIST = os.path.join(ROOT, 'web_dist')
SITE = (sys.argv[1] if len(sys.argv) > 1 else 'https://benimle-ders-calis.vercel.app').rstrip('/')
DESC = ('Pixel-art odanda sanal çalışma arkadaşınla ders çalış: 10 odak tekniği, sınav geri sayımı, '
        'kayıt ve istatistikler, arkadaşlarla çalışma odaları ve 17 mola oyunu. Kurulum gerektirmez.')

HEAD = f'''  <meta name="description" content="{DESC}" />
  <link rel="icon" type="image/png" href="favicon.png" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Benimle Ders Çalış" />
  <meta property="og:description" content="{DESC}" />
  <meta property="og:url" content="{SITE}/" />
  <meta property="og:image" content="{SITE}/og.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
'''

# .vercel bağlantısı korunur, geri kalan her şey baştan üretilir.
os.makedirs(DIST, exist_ok=True)
for name in os.listdir(DIST):
    if name in ('.vercel', '.vercelignore'):
        continue
    path = os.path.join(DIST, name)
    shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)

shutil.copytree(ASSETS, DIST, dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.bak'))
shutil.copytree(EXTRAS, DIST, dirs_exist_ok=True)

index = os.path.join(DIST, 'index.html')
with open(index, encoding='utf-8', newline='') as f:
    html = f.read()
marker = '  <link rel="stylesheet" href="css/fonts.css" />'
if marker not in html:
    sys.exit('index.html içinde beklenen satır bulunamadı')
with open(index, 'w', encoding='utf-8', newline='') as f:
    f.write(html.replace(marker, HEAD + marker, 1))
print('hazır:', DIST)
