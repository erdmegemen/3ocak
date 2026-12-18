# arac/ — yardımcı araçlar

Sitenin kendisi değil; yedek, QR ve fotoğraf hazırlamak için. Site dosyalarına dokunmazlar.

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
- Önizleme yedekte de çalışır (nasıl yapıldığı `icerik.js`'in başında yazıyor).

## QR kod ve kart

```
pip install segno pillow reportlab fonttools brotli pymupdf cairosvg zxing-cpp   # bir kez
python3 arac/qr-olustur.py                          # → /mnt/project-files/qr/
python3 arac/qr-olustur.py --yazi "Işığım, 3 Ocak"  # kartın alt yazısını değiştir
```

Adres: `https://erdmegemen.github.io/3ocak/`, hata düzeltme H. Çıktılar: `qr.svg`, `qr-2400.png`,
`kart-6x6cm.pdf` / `.png` (6x6 cm), `kart-a4.pdf` (A4'te kesim işaretli). Betik sonunda her
çıktıyı okutup doğrular. Basarken ölçek %100 olmalı ("sayfaya sığdır" kapalı).

## Fotoğrafları hazırlama

```
pip install pillow pillow-heif                       # bir kez (pillow-heif = iPhone HEIC)
python3 arac/foto-hazirla.py ~/yuklenenler/           # → foto/ani-01.jpg, ani-02.jpg…
python3 arac/foto-hazirla.py a.HEIC b.jpg --icerik    # + icerik.js için hazır fotograflar: [...]
python3 arac/foto-hazirla.py klasor/ --deneme         # hiçbir şey yazmadan ne olacağını göster
python3 arac/foto-kontrol.py                          # icerik.js'teki fotoğraflar yerinde mi?
```

- JPEG / PNG / WEBP / HEIC (ve AVIF, GIF, BMP, TIFF) okur. Uzantı şart değil; tür dosyanın
  ilk baytlarından anlaşılır. Video (Live Photo .MOV), metin vb. ve birebir aynı dosyalar atlanır.
- Her fotoğraf: EXIF yönü uygulanır (yan yatık çıkmaz), sRGB'ye çevrilir (iPhone P3 renkleri
  solmasın), saydamlık krem zeminle birleşir, uzun kenar ≤ 1600 px, progresif JPEG kalite 82.
  **EXIF, GPS konumu ve tüm metadata silinir.**
- Sıra çekim tarihine göredir (`--sira ad|verilen` ile değişir). Var olan `ani-NN.jpg`
  dosyalarının üstüne yazmaz, ilk boş numaradan devam eder (`--baslangic 1 --uzerine-yaz`).
- Diğer seçenekler: `--cikti foto/`, `--onek ani`, `--uzun-kenar 1600`, `--kalite 82`.
- Özet tabloda çekim tarihi ve "Mart 2026" biçiminde ay-yıl yazar; `--icerik` bunu
  `tarih:` alanına koyar (`not:` boş gelir, sen doldur).
- pillow-heif kurulamazsa HEIC için `sips` (macOS) / `heif-convert` / ffmpeg ≥ 7 denenir;
  hiçbiri yoksa dosya atlanır ve ne kurulacağı yazılır.
- `foto-kontrol.py`: her `foto:` alanını ve `fotolar: [...]` listesini tarar; eksik dosyaları,
  hâlâ `.svg` örnek olanları, 900 KB'tan büyükleri ve foto/ içinde kullanılmayanları listeler.
  Çıkış kodu: eksik varsa 1, yalnız .svg kaldıysa 2, tamamsa 0.
