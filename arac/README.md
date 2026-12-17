# arac/ — yardımcı araçlar

Sitenin kendisi değil; yedek ve QR üretmek için. Site dosyalarına dokunmazlar.

## İnternetsiz yedek (USB)

```
arac/yedek-olustur.sh            # → /mnt/project-files/yedek/3ocak-yedek/ ve 3ocak-yedek.zip
arac/yedek-olustur.sh /baska/yer # istersen başka klasöre
```

- `3ocak-yedek/3 Ocak.html` dosyasına çift tıklamak yeter: internet ve sunucu gerekmez.
  `dosyalar/` klasörü HTML'in yanında kalmalı (şarkılar orada).
- İçerik (yazılar, fotoğraflar, şarkılar) değişince komutu yeniden çalıştır; yedek sıfırdan üretilir.
- Ne yapıyor: `uygulama.js` + three.js esbuild ile klasik betiğe paketlenir (file:// modül açmaz),
  fotoğraflar ve fontlar data: olarak gömülür (canvas/WebGL file:// hatası olmasın), müzik
  Web Audio yerine doğrudan `audio.volume` ile çalar (file:// altında Web Audio sesi susturur).
  Sadece yedekte; site dosyaları değişmez. Tarih kilidi aynen çalışır (3 Ocak 2027, 20.00).
- Gerekenler: node; esbuild yoksa `/tmp/esb`'ye kendisi kurar (`ESBUILD_DIR` ile değişir), `zip`.
- Deneme (başsız Chrome, file://):
  `NODE_PATH=/tmp/pp/node_modules node arac/yedek-dogrula.cjs "/mnt/project-files/yedek/3ocak-yedek/3 Ocak.html" /tmp/ss`
- Önizleme yedekte de çalışır: dosya adresinin sonuna `?tarih=2027-01-03&adim=anilar`.

## QR kod ve kart

```
pip install segno pillow reportlab fonttools brotli pymupdf cairosvg zxing-cpp   # bir kez
python3 arac/qr-olustur.py                          # → /mnt/project-files/qr/
python3 arac/qr-olustur.py --yazi "Işığım, 3 Ocak"  # kartın alt yazısını değiştir
```

Adres: `https://erdmegemen.github.io/3ocak/`, hata düzeltme H. Çıktılar: `qr.svg`, `qr-2400.png`,
`kart-6x6cm.pdf` / `.png` (6x6 cm), `kart-a4.pdf` (A4'te kesim işaretli). Betik sonunda her
çıktıyı okutup doğrular. Basarken ölçek %100 olmalı ("sayfaya sığdır" kapalı).
