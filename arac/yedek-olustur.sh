#!/usr/bin/env bash
# İnternetsiz yedeği (USB için) üretir.  Kullanım:  arac/yedek-olustur.sh [çıktı-kökü]
# Varsayılan çıktı: /mnt/project-files/yedek/  →  3ocak-yedek/  ve  3ocak-yedek.zip
set -euo pipefail
KOK="$(cd "$(dirname "$0")/.." && pwd)"
HEDEF="${1:-/mnt/project-files/yedek}"; HEDEF="${HEDEF%/}"
ESB="${ESBUILD_DIR:-/tmp/esb}"
if [ ! -d "$ESB/node_modules/esbuild" ]; then
  echo "esbuild kuruluyor → $ESB"; mkdir -p "$ESB"
  (cd "$ESB" && { [ -f package.json ] || npm init -y >/dev/null; } && npm i --silent esbuild)
fi
IS="$(mktemp -d /tmp/yedek-is-XXXX)"; trap 'rm -rf "$IS"' EXIT
node "$KOK/arac/yedek-olustur.mjs" "$KOK" "$IS/3ocak-yedek" "$ESB"
# zip (mp3'ler zaten sıkışık: -n ile sıkıştırmadan saklanır)
(cd "$IS" && zip -qr -X -n .mp3:.m4a:.ogg:.mp4:.webm 3ocak-yedek.zip 3ocak-yedek)
mkdir -p "$HEDEF"
rm -rf "$HEDEF/3ocak-yedek" "$HEDEF/3ocak-yedek.zip"
cp -r "$IS/3ocak-yedek" "$HEDEF/"
cp "$IS/3ocak-yedek.zip" "$HEDEF/"
sleep "${DOGRULA_BEKLE:-10}"
# ağ diskine yazılanı tekrar okuyup doğrula
# Not: bu disk medya dosyalarına (mp3, svg, png…) C2PA köken bilgisi ekliyor; onlar birebir aynı olmaz,
# sadece var mı / boyutu küçülmemiş mi diye bakılır. Diğer dosyalar bayt bayt karşılaştırılır.
(cd "$IS" && find 3ocak-yedek -type f | sort | while read -r f; do
  if [[ "$f" =~ \.(mp3|m4a|ogg|wav|mp4|webm|svg|png|jpe?g|webp|gif)$ ]]; then
    [ -f "$HEDEF/$f" ] && [ "$(stat -c%s "$HEDEF/$f")" -ge "$(stat -c%s "$f")" ] || { echo "HATA: eksik kopya: $f"; exit 1; }
  else cmp -s "$f" "$HEDEF/$f" || { echo "HATA: kopya farklı: $f"; exit 1; }; fi
done)
cmp -s "$IS/3ocak-yedek.zip" "$HEDEF/3ocak-yedek.zip" || { echo "HATA: zip kopyası farklı"; exit 1; }
du -sh "$HEDEF/3ocak-yedek" "$HEDEF/3ocak-yedek.zip"
echo "Tamam: \"$HEDEF/3ocak-yedek/3 Ocak.html\""
