#!/usr/bin/env python3
"""icerik.js'te geçen bütün fotoğraf yollarını (her `foto:` alanı ve `fotolar: [...]` listesi)
kontrol eder: dosya yok mu, hâlâ .svg örnek mi, gereğinden büyük mü?

Kullanım:
  python3 arac/foto-kontrol.py [icerik.js]

Çıkış kodu: eksik dosya varsa 1, yalnız .svg örnek kaldıysa 2, hepsi tamamsa 0.
icerik.js node ile gerçekten çalıştırılarak okunur (yorum satırlarındaki örnekler sayılmaz);
node yoksa yorumları atlayan basit bir metin taraması yapılır.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
BUYUK = 900 * 1024  # bundan büyük fotoğraf için uyarı (telefonda yavaş açılır)

NODE_BETIK = r"""
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(process.argv[1], 'utf8'), ctx, { filename: 'icerik.js' });
const C = ctx.window.ICERIK || {};
const out = [];
(function gez(o, yol) {
  if (Array.isArray(o)) return o.forEach((x, i) => gez(x, `${yol}[${i}]`));
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) {
    const y = yol ? `${yol}.${k}` : k;
    if (k === 'foto' && typeof v === 'string') out.push([y, v]);
    else if (k === 'fotolar' && Array.isArray(v)) v.forEach((s, i) => typeof s === 'string' && out.push([`${y}[${i}]`, s]));
    else gez(v, y);
  }
})(C, '');
process.stdout.write(JSON.stringify(out));
"""


def node_ile(icerik: Path):
    node = shutil.which("node")
    if not node:
        return None
    try:
        r = subprocess.run([node, "-e", NODE_BETIK, str(icerik)], capture_output=True, text=True, timeout=30)
    except Exception:
        return None
    if r.returncode != 0:
        print("uyarı: icerik.js node ile çalıştırılamadı (sözdizimi hatası olabilir):", file=sys.stderr)
        print("  " + (r.stderr.strip().splitlines() or ["?"])[-1], file=sys.stderr)
        return None
    return [tuple(x) for x in json.loads(r.stdout)]


def metinle(icerik: Path):
    """Yedek: yorumları temizle, foto: "..." ve fotolar: [ ... ] ara (konum = satır no)."""
    metin = icerik.read_text(encoding="utf-8")
    metin = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), metin, flags=re.S)
    metin = "\n".join(re.sub(r'^\s*//.*$|(?<=[,\[{\s])//[^"\n]*$', "", s) for s in metin.split("\n"))
    out = []
    for m in re.finditer(r'\bfoto\s*:\s*["\']([^"\']*)["\']', metin):
        out.append((f"satır {metin.count(chr(10), 0, m.start()) + 1} foto", m.group(1)))
    for m in re.finditer(r"\bfotolar\s*:\s*\[(.*?)\]", metin, flags=re.S):
        satir = metin.count("\n", 0, m.start()) + 1
        for i, s in enumerate(re.findall(r'["\']([^"\']*)["\']', m.group(1))):
            out.append((f"satır {satir} fotolar[{i}]", s))
    return out


def main():
    icerik = Path(sys.argv[1]) if len(sys.argv) > 1 else KOK / "icerik.js"
    if not icerik.is_file():
        sys.exit(f"bulunamadı: {icerik}")
    kok = icerik.resolve().parent
    kayitlar = node_ile(icerik)
    yontem = "node"
    if kayitlar is None:
        kayitlar, yontem = metinle(icerik), "metin taraması"

    eksik, svg, buyuk, tamam = [], [], [], []
    for konum, yol in kayitlar:
        if not yol:
            continue
        dosya = kok / yol
        if not dosya.is_file():
            eksik.append((konum, yol))
        elif dosya.suffix.lower() == ".svg":
            svg.append((konum, yol))
        else:
            boyut = dosya.stat().st_size
            (buyuk if boyut > BUYUK else tamam).append((konum, yol, boyut))

    def yaz(baslik, liste, ek=lambda x: ""):
        if liste:
            print(f"\n{baslik} ({len(liste)}):")
            g = max(len(x[0]) for x in liste)
            for x in liste:
                print(f"  {x[0].ljust(g)}  {x[1]}{ek(x)}")

    print(f"{icerik} — {len(kayitlar)} fotoğraf alanı ({yontem})")
    yaz("EKSİK — dosya yok", eksik)
    yaz("Hâlâ .svg örnek", svg)
    yaz(f"Büyük (> {BUYUK // 1024} KB; arac/foto-hazirla.py ile küçült)", buyuk,
        lambda x: f"  {x[2] / 1024:.0f} KB")
    yaz("Tamam", tamam, lambda x: f"  {x[2] / 1024:.0f} KB")

    kullanilan = {y for _, y in kayitlar}
    klasor = kok / "foto"
    if klasor.is_dir():
        artik = sorted(f"foto/{f.name}" for f in klasor.iterdir()
                       if f.is_file() and not f.name.startswith(".") and f"foto/{f.name}" not in kullanilan)
        if artik:
            print(f"\nfoto/ içinde olup kullanılmayan ({len(artik)}): " + ", ".join(artik))

    if eksik:
        print("\nSonuç: eksik dosya var.")
        sys.exit(1)
    if svg:
        print("\nSonuç: dosyalar yerinde ama örnek .svg'ler duruyor.")
        sys.exit(2)
    print("\nSonuç: hepsi gerçek fotoğraf, eksik yok.")


if __name__ == "__main__":
    main()
