#!/usr/bin/env python3
"""Fotoğrafları siteye hazırla: döndür, metadatayı (GPS dahil) sil, sRGB'ye çevir,
uzun kenarı 1600 px'e indir, progresif JPEG olarak ani-01.jpg, ani-02.jpg… diye kaydet.

Kullanım:
  python3 arac/foto-hazirla.py <klasör-veya-dosyalar…> [--cikti foto/] [--onek ani] [--icerik]

- JPEG / PNG / WEBP / HEIC / HEIF / AVIF / GIF / BMP / TIFF okur. Uzantı şart değil: tür,
  dosyanın ilk baytlarından anlaşılır (yüklenen dosyalar uzantısız gelebilir).
- HEIC için `pip install pillow-heif` gerekir; yoksa macOS'ta `sips`, Linux'ta `heif-convert`
  denenir, o da yoksa açıkça söylenir.
- Sıra varsayılan olarak çekim tarihine göredir (EXIF), tarihsizler sona, ada göre.
- Var olan ani-NN.jpg dosyalarının üstüne yazmaz: numaralandırma ilk boş sayıdan başlar
  (`--baslangic 1 --uzerine-yaz` ile baştan yazılır).
"""
import argparse
import hashlib
import io
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

try:
    from PIL import Image, ImageCms, ImageOps
except ImportError:
    sys.exit("Pillow gerekli:  pip install pillow pillow-heif")

try:
    if os.environ.get("FOTO_HAZIRLA_HEIF_YOK"):  # yedek yolu denemek için
        raise ImportError
    import pillow_heif  # type: ignore

    pillow_heif.register_heif_opener()
    try:
        pillow_heif.register_avif_opener()
    except Exception:
        pass
    HEIF_OK = True
except Exception:
    HEIF_OK = False

Image.MAX_IMAGE_PIXELS = 400_000_000  # büyük panoramalar "decompression bomb" sanılmasın

AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
         "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]

VIDEO_TURLERI = {"video (mp4/mov)", "video"}


# ── tür tespiti (sihirli baytlar) ────────────────────────────────────────────
def tur_bul(yol: Path) -> str | None:
    try:
        with open(yol, "rb") as f:
            b = f.read(64)
    except OSError:
        return None
    if b.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if b.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "webp"
    if b[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if b[:2] == b"BM":
        return "bmp"
    if b[:4] in (b"II*\x00", b"MM\x00*"):
        return "tiff"
    if b[4:8] == b"ftyp":
        marka = b[8:12]
        uyumlu = b[8:64]
        if marka in (b"heic", b"heix", b"heim", b"heis", b"hevc", b"hevx") or b"heic" in uyumlu:
            return "heic"
        if marka in (b"avif", b"avis"):
            return "avif"
        if marka in (b"mif1", b"msf1"):
            return "avif" if b"avif" in uyumlu else "heic"
        return "video (mp4/mov)"
    return None


# ── HEIC yedek yolları ───────────────────────────────────────────────────────
def heic_disaridan_ac(yol: Path) -> Image.Image:
    """pillow-heif yoksa: sips (macOS) / heif-convert / ffmpeg dene."""
    gecici = Path(tempfile.mkdtemp(prefix="foto-hazirla-"))
    hedef = gecici / "cikti.png"
    denemeler = []
    if shutil.which("sips"):
        denemeler.append(["sips", "-s", "format", "png", str(yol), "--out", str(hedef)])
    if shutil.which("heif-convert"):
        denemeler.append(["heif-convert", str(yol), str(hedef)])
    if shutil.which("ffmpeg"):  # ffmpeg ≥ 7 HEIF okuyabilir; eskiler okuyamaz
        denemeler.append(["ffmpeg", "-v", "error", "-y", "-i", str(yol), "-frames:v", "1", str(hedef)])
    try:
        for komut in denemeler:
            try:
                subprocess.run(komut, check=True, capture_output=True, timeout=120)
            except Exception:
                continue
            if hedef.exists() and hedef.stat().st_size > 0:
                im = Image.open(hedef)
                im.load()
                return im
    finally:
        shutil.rmtree(gecici, ignore_errors=True)
    raise RuntimeError("HEIC okunamadı. Çözüm:  pip install pillow-heif   (sonra komutu tekrar çalıştır)")


# ── EXIF tarihi ──────────────────────────────────────────────────────────────
def exif_tarih(im: Image.Image) -> datetime | None:
    try:
        exif = im.getexif()
    except Exception:
        return None
    adaylar = []
    try:
        ifd = exif.get_ifd(0x8769)  # Exif IFD
        adaylar += [ifd.get(0x9003), ifd.get(0x9004)]  # DateTimeOriginal, DateTimeDigitized
    except Exception:
        pass
    adaylar.append(exif.get(0x0132))  # DateTime
    for d in adaylar:
        if isinstance(d, bytes):
            d = d.decode("ascii", "ignore")
        if not isinstance(d, str):
            continue
        d = d.strip("\x00 ").strip()
        for kalip in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y:%m:%d"):
            try:
                t = datetime.strptime(d[: len(datetime(2000, 1, 1).strftime(kalip))], kalip)
                if t.year > 1990:
                    return t
            except ValueError:
                continue
    return None


def ay_yil(t: datetime | None) -> str:
    return f"{AYLAR[t.month - 1]} {t.year}" if t else ""


# ── görüntü işleme ───────────────────────────────────────────────────────────
def srgb_yap(im: Image.Image) -> Image.Image:
    """Gömülü ICC profili (ör. iPhone Display P3) varsa sRGB'ye dönüştür."""
    icc = im.info.get("icc_profile")
    if im.mode == "CMYK" and not icc:
        return im.convert("RGB")
    if icc:
        try:
            kaynak = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            hedef = ImageCms.createProfile("sRGB")
            mod = "RGBA" if im.mode in ("RGBA", "LA", "PA") else "RGB"
            if im.mode not in ("RGB", "RGBA", "CMYK"):
                im = im.convert(mod)
            return ImageCms.profileToProfile(im, kaynak, hedef, outputMode=mod if im.mode != "CMYK" else "RGB",
                                             renderingIntent=ImageCms.Intent.PERCEPTUAL)
        except Exception as e:  # bozuk profil: dönüştürmeden devam
            print(f"  uyarı: renk profili okunamadı ({e}); olduğu gibi kullanılıyor", file=sys.stderr)
    return im


def duzlestir(im: Image.Image) -> Image.Image:
    """Saydamlığı krem bir zeminle birleştir (JPEG saydam olamaz; siyah çıkmasın)."""
    if im.mode in ("RGBA", "LA", "PA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA")
        zemin = Image.new("RGB", im.size, (250, 246, 240))
        zemin.paste(im, mask=im.getchannel("A"))
        return zemin
    if im.mode != "RGB":
        return im.convert("RGB")
    return im


def isle(yol: Path, tur: str, uzun_kenar: int):
    if tur == "heic" and not HEIF_OK:
        im = heic_disaridan_ac(yol)
    else:
        im = Image.open(yol)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(0)
    tarih = exif_tarih(im)
    ilk_boyut = im.size
    im = ImageOps.exif_transpose(im)  # EXIF yönü (6/8/3…) uygulanır
    if im.mode in ("I;16", "I;16B", "I;16L", "I", "F"):
        im = im.convert("RGB")
    im = srgb_yap(im)
    im = duzlestir(im)
    if max(im.size) > uzun_kenar:
        im.thumbnail((uzun_kenar, uzun_kenar), Image.LANCZOS)
    return im, tarih, ilk_boyut


def kaydet(im: Image.Image, hedef: Path, kalite: int):
    # exif/icc parametresi verilmediği için hiçbir metadata (GPS dahil) yazılmaz.
    tmp = hedef.with_suffix(".tmp.jpg")
    im.save(tmp, "JPEG", quality=kalite, progressive=True, optimize=True, subsampling="4:2:0")
    os.replace(tmp, hedef)


# ── yardımcılar ──────────────────────────────────────────────────────────────
def boyut_yaz(n: int) -> str:
    if n >= 1024 * 1024:
        return f"{n / 1024 / 1024:.1f} MB"
    return f"{n / 1024:.0f} KB"


def dosyalari_topla(girdiler):
    dosyalar = []
    for g in girdiler:
        p = Path(g).expanduser()
        if p.is_dir():
            for alt in sorted(p.rglob("*")):
                if alt.is_file() and not alt.name.startswith("."):
                    dosyalar.append(alt)
        elif p.is_file():
            dosyalar.append(p)
        else:
            print(f"uyarı: bulunamadı: {g}", file=sys.stderr)
    return dosyalar


def ilk_bos_numara(cikti: Path, onek: str) -> int:
    en_buyuk = 0
    kalip = re.compile(rf"^{re.escape(onek)}-(\d+)\.jpg$", re.I)
    if cikti.is_dir():
        for f in cikti.iterdir():
            m = kalip.match(f.name)
            if m:
                en_buyuk = max(en_buyuk, int(m.group(1)))
    return en_buyuk + 1


def tablo(satirlar, basliklar):
    genislik = [max(len(str(x)) for x in sutun) for sutun in zip(basliklar, *satirlar)]
    def satir(s):
        return "  ".join(str(x).ljust(w) for x, w in zip(s, genislik)).rstrip()
    print(satir(basliklar))
    print("  ".join("-" * w for w in genislik))
    for s in satirlar:
        print(satir(s))


def main():
    ap = argparse.ArgumentParser(description="Fotoğrafları site için küçült, döndür, metadatasını sil.")
    ap.add_argument("girdiler", nargs="+", help="klasör(ler) ve/veya dosya(lar)")
    ap.add_argument("--cikti", default="foto/", help="çıktı klasörü (varsayılan: foto/)")
    ap.add_argument("--onek", default="ani", help="dosya adı ön eki (varsayılan: ani → ani-01.jpg)")
    ap.add_argument("--uzun-kenar", type=int, default=1600, help="en uzun kenar, px (varsayılan 1600)")
    ap.add_argument("--kalite", type=int, default=82, help="JPEG kalitesi (varsayılan 82)")
    ap.add_argument("--sira", choices=["tarih", "ad", "verilen"], default="tarih",
                    help="numaralandırma sırası: tarih (EXIF, varsayılan), ad, verilen (komut satırındaki sıra)")
    ap.add_argument("--baslangic", type=int, help="ilk numara (varsayılan: klasördeki ilk boş numara)")
    ap.add_argument("--uzerine-yaz", action="store_true", help="aynı adlı dosya varsa üstüne yaz")
    ap.add_argument("--icerik", action="store_true", help="icerik.js için yapıştırmaya hazır fotograflar: [...] yazdır")
    ap.add_argument("--deneme", action="store_true", help="hiçbir şey yazma, sadece ne olacağını göster")
    a = ap.parse_args()

    cikti = Path(a.cikti).expanduser()
    dosyalar = dosyalari_topla(a.girdiler)
    if not dosyalar:
        sys.exit("Hiç dosya bulunamadı.")

    # 1) tür tespiti + çift dosya ayıklama
    adaylar, atlanan, gorulen = [], [], {}
    for d in dosyalar:
        tur = tur_bul(d)
        if tur is None:
            atlanan.append((d, "resim değil / tanınmadı"))
            continue
        if tur in VIDEO_TURLERI:
            atlanan.append((d, "video (Live Photo .MOV olabilir), atlandı"))
            continue
        h = hashlib.sha1(d.read_bytes()).hexdigest()
        if h in gorulen:
            atlanan.append((d, f"aynısı zaten var: {gorulen[h].name}"))
            continue
        gorulen[h] = d
        adaylar.append((d, tur))

    # 2) işle (bellekte), tarihleri topla
    sonuc = []
    for d, tur in adaylar:
        try:
            im, tarih, ilk = isle(d, tur, a.uzun_kenar)
        except Exception as e:
            atlanan.append((d, f"açılamadı: {e}"))
            continue
        sonuc.append({"yol": d, "tur": tur, "im": im, "tarih": tarih, "ilk": ilk})

    if a.sira == "tarih":
        sonuc.sort(key=lambda s: (s["tarih"] is None, s["tarih"] or datetime.max, s["yol"].name.lower()))
    elif a.sira == "ad":
        sonuc.sort(key=lambda s: str(s["yol"]).lower())

    # 3) adlandır + kaydet
    if not a.deneme:
        cikti.mkdir(parents=True, exist_ok=True)
    no = a.baslangic if a.baslangic is not None else ilk_bos_numara(cikti, a.onek)
    basamak = max(2, len(str(no + len(sonuc) - 1)))
    satirlar, toplam_once, toplam_sonra = [], 0, 0
    for s in sonuc:
        while True:
            ad = f"{a.onek}-{no:0{basamak}d}.jpg"
            hedef = cikti / ad
            no += 1
            if a.uzerine_yaz or not hedef.exists():
                break
        s["ad"] = ad
        once = s["yol"].stat().st_size
        if a.deneme:
            buf = io.BytesIO()
            s["im"].save(buf, "JPEG", quality=a.kalite, progressive=True, optimize=True)
            sonra = buf.tell()
        else:
            kaydet(s["im"], hedef, a.kalite)
            sonra = hedef.stat().st_size
        toplam_once += once
        toplam_sonra += sonra
        w, h = s["im"].size
        satirlar.append([
            s["yol"].name, s["tur"].upper(), ad, boyut_yaz(once), boyut_yaz(sonra),
            f"{s['ilk'][0]}x{s['ilk'][1]}", f"{w}x{h}",
            s["tarih"].strftime("%Y-%m-%d %H:%M") if s["tarih"] else "-",
            ay_yil(s["tarih"]) or "-",
        ])

    print()
    if satirlar:
        tablo(satirlar, ["girdi", "tür", "yeni ad", "önce", "sonra", "ilk boyut", "yeni boyut", "çekim", "ay-yıl"])
        print(f"\n{len(satirlar)} fotoğraf {'(deneme, yazılmadı) ' if a.deneme else ''}→ {cikti}/   "
              f"toplam {boyut_yaz(toplam_once)} → {boyut_yaz(toplam_sonra)}. "
              "EXIF/GPS ve tüm metadata silindi.")
    if atlanan:
        print("\nAtlananlar:")
        for d, neden in atlanan:
            print(f"  {d}: {neden}")
    if any(s["tur"] == "heic" for s in sonuc) and not HEIF_OK:
        print("\nnot: pillow-heif yok; HEIC dış araçla açıldı (EXIF tarihi okunamamış olabilir). "
              "Önerilen:  pip install pillow-heif", file=sys.stderr)

    if a.icerik and sonuc:
        # yol, site köküne (arac/'ın bir üstü, icerik.js'in yanı) göre yazılır
        kok = Path(__file__).resolve().parent.parent
        try:
            onek_yol = cikti.resolve().relative_to(kok).as_posix()
        except ValueError:
            onek_yol = cikti.as_posix().rstrip("/")
        print("\n// ── icerik.js için (notları sen doldur) ──")
        print("  fotograflar: [")
        for s in sonuc:
            print(f'    {{ foto: "{onek_yol}/{s["ad"]}", not: "", tarih: "{ay_yil(s["tarih"])}" }},')
        print("  ],")
        ilk6 = ", ".join(f'"{onek_yol}/{s["ad"]}"' for s in sonuc[:6])
        print(f"  // oyunlar.hafiza.fotolar için (6 tane): [{ilk6}]")

    if not sonuc:
        sys.exit(1)


if __name__ == "__main__":
    main()
