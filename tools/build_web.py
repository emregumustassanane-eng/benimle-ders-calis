"""Tanıtım sitesini web_dist/ içine üretir: davet sayfası + gizlilik/hesap silme sayfası.

Uygulamanın web sürümü 28 Aralık 2026'da kaldırıldı; yalnızca web/ klasörü yayımlanır.
Site silinmemeli: uygulamadaki gizlilik ve davet bağlantıları ile Play Console bu adresi kullanır.

Kullanım: python tools/build_web.py
Yayımlama: web_dist'i git dışı bir klasöre kopyalayıp orada `vercel deploy --prod --yes`
"""
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'web_dist')

# .vercel bağlantısı korunur, geri kalan her şey baştan üretilir.
os.makedirs(DIST, exist_ok=True)
for name in os.listdir(DIST):
    if name in ('.vercel', '.vercelignore'):
        continue
    path = os.path.join(DIST, name)
    shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
shutil.copytree(os.path.join(ROOT, 'web'), DIST, dirs_exist_ok=True)
print('hazır:', DIST)
