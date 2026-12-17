#!/usr/bin/env python3
"""Baskıya hazır QR kod + küçük kart üretir ve hepsinin okunabildiğini doğrular.

Kullanım:
  python3 arac/qr-olustur.py [--yazi "3 Ocak, 20.00"] [--cikti /mnt/project-files/qr/]
Gerekenler (bir kez):  pip install segno pillow reportlab fonttools brotli pymupdf cairosvg zxing-cpp

Çıktılar:
  qr.svg            sade QR (vektör, krem zemin, sessiz bölge 4 modül)
  qr-2400.png       sade QR, 2400x2400 px
  kart-6x6cm.pdf    6x6 cm kart (vektör; %100 ölçekle bas)
  kart-6x6cm.png    aynı kart, 1200 dpi (2835x2835 px)
  kart-a4.pdf       A4 sayfada ortalanmış kart + kesim işaretleri (evde basmak için)
"""
import argparse, io, os, sys, tempfile, time

import segno
from PIL import Image, ImageFilter
import zxingcpp

URL = "https://erdmegemen.github.io/3ocak/"
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

KREM = "#FBF6EC"      # kart zemini
KOYU = "#1A1016"      # modüller: neredeyse siyah (okunabilirlik için)
GUL = "#B4495F"       # küçük kalp
YAZI = "#2B1D24"

ap = argparse.ArgumentParser()
ap.add_argument("--yazi", default="3 Ocak, 20.00", help="kartın altındaki yazı")
ap.add_argument("--cikti", default="/mnt/project-files/qr/")
ap.add_argument("--hata", default="h", choices=["h", "q"], help="hata düzeltme seviyesi")
A = ap.parse_args()
os.makedirs(A.cikti, exist_ok=True)
P = lambda ad: os.path.join(A.cikti, ad)

qr = segno.make(URL, error=A.hata, micro=False, boost_error=False)
print(f"QR: sürüm {qr.version}, hata düzeltme {qr.error}, {qr.symbol_size(border=0)[0]} modül")

# ── 1) sade QR: SVG + büyük PNG ──
qr.save(P("qr.svg"), kind="svg", scale=10, border=4, dark=KOYU, light=KREM, xmldecl=True, svgns=True,
        title="3 Ocak", unit=None)
# baskı programlarında serbestçe büyütülebilsin diye viewBox ekle
_s = open(P("qr.svg"), encoding="utf-8").read()
_w = qr.symbol_size(scale=10, border=4)[0]
if "viewBox" not in _s:
    open(P("qr.svg"), "w", encoding="utf-8").write(_s.replace("<svg ", f'<svg viewBox="0 0 {_w} {_w}" ', 1))
modul = qr.symbol_size(border=4)[0]
olcek = -(-2400 // modul)  # tam sayı ölçek, en az 2400 px
buf = io.BytesIO(); qr.save(buf, kind="png", scale=olcek, border=4, dark=KOYU, light=KREM); buf.seek(0)
Image.open(buf).convert("RGB").resize((2400, 2400), Image.NEAREST if (modul * olcek) == 2400 else Image.LANCZOS).save(P("qr-2400.png"), dpi=(600, 600))

# ── 2) kart (reportlab, vektör) ──
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont


def font_hazirla():
    """Sitenin yazı tipini (Playfair Display italik, woff2) reportlab için TTF'e çevirir."""
    try:
        from fontTools.ttLib import TTFont as FT
        from fontTools.merge import Merger
        tmp = tempfile.mkdtemp()
        yollar = []
        for ad in ["playfair-italic-latin.woff2", "playfair-italic-latin-ext.woff2"]:
            f = FT(os.path.join(KOK, "fontlar", ad)); f.flavor = None
            # değişken font → reportlab statik ister: 400 ağırlıkta örnekle
            if "fvar" in f:
                from fontTools.varLib import instancer
                f = instancer.instantiateVariableFont(f, {"wght": 400})
            y = os.path.join(tmp, ad.replace(".woff2", ".ttf")); f.save(y); yollar.append(y)
        try:
            m = Merger().merge(yollar); y = os.path.join(tmp, "playfair-italic.ttf"); m.save(y)
        except Exception:
            y = yollar[0]  # birleşmezse temel Latin yeter (Türkçe ğ/ş/ı için latin-ext gerekir)
        pdfmetrics.registerFont(TTFont("Yazi", y))
        return "Yazi"
    except Exception as e:
        print("uyarı: site yazı tipi yüklenemedi, DejaVu kullanılıyor:", e)
        for y in ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"]:
            if os.path.exists(y):
                pdfmetrics.registerFont(TTFont("Yazi", y)); return "Yazi"
        return "Times-Italic"


FONT = font_hazirla()
KART = 60 * mm


def kalp(c, cx, cy, w, renk):
    """cx,cy: kalbin ortası; w: genişlik."""
    s = w / 2
    p = c.beginPath()
    p.moveTo(cx, cy - s * 0.95)
    p.curveTo(cx - s * 0.35, cy - s * 0.55, cx - s * 1.0, cy - s * 0.25, cx - s * 1.0, cy + s * 0.28)
    p.curveTo(cx - s * 1.0, cy + s * 0.75, cx - s * 0.45, cy + s * 0.95, cx, cy + s * 0.5)
    p.curveTo(cx + s * 0.45, cy + s * 0.95, cx + s * 1.0, cy + s * 0.75, cx + s * 1.0, cy + s * 0.28)
    p.curveTo(cx + s * 1.0, cy - s * 0.25, cx + s * 0.35, cy - s * 0.55, cx, cy - s * 0.95)
    p.close()
    c.setFillColor(HexColor(renk)); c.drawPath(p, stroke=0, fill=1)


def kart_ciz(c, x0, y0):
    """(x0,y0) sol-alt köşe, 60x60 mm kart."""
    c.setFillColor(HexColor(KREM)); c.rect(x0, y0, KART, KART, stroke=0, fill=1)
    n = qr.symbol_size(border=0)[0]
    qr_mm = 34 * mm                    # modül alanı
    m = qr_mm / n                      # ~1.17 mm/modül (sürüm 3)
    qx = x0 + (KART - qr_mm) / 2
    qy_ust = y0 + KART - 6.5 * mm      # üst kenardan 6.5 mm (>4 modül sessiz bölge)
    c.setFillColor(HexColor(KOYU))
    # bütün modüller tek yol: bitişik kareler arasında kılcal açık çizgi kalmasın
    yol = c.beginPath()
    for r, satir in enumerate(qr.matrix):
        col = 0
        while col < n:
            if satir[col] & 1:
                bas = col
                while col < n and satir[col] & 1: col += 1
                yol.rect(qx + bas * m, qy_ust - (r + 1) * m, (col - bas) * m, m)
            else:
                col += 1
    c.drawPath(yol, stroke=0, fill=1, fillMode=1)  # nonzero: üst üste binenler birleşir
    alt = qy_ust - qr_mm
    kalp(c, x0 + KART / 2, alt - 4.6 * mm, 2.6 * mm, GUL)
    c.setFillColor(HexColor(YAZI))
    boy = 10.5
    while pdfmetrics.stringWidth(A.yazi, FONT, boy) > KART - 10 * mm and boy > 6: boy -= 0.5
    c.setFont(FONT, boy)
    c.drawCentredString(x0 + KART / 2, alt - 11.2 * mm, A.yazi)


c = rl_canvas.Canvas(P("kart-6x6cm.pdf"), pagesize=(KART, KART))
c.setTitle("3 Ocak · QR kart"); c.setAuthor("")
kart_ciz(c, 0, 0); c.showPage(); c.save()

# A4 + kesim işaretleri
c = rl_canvas.Canvas(P("kart-a4.pdf"), pagesize=A4)
c.setTitle("3 Ocak · QR kart (A4)")
W, H = A4; x0, y0 = (W - KART) / 2, (H - KART) / 2
kart_ciz(c, x0, y0)
c.setStrokeColor(HexColor("#999999")); c.setLineWidth(0.3)
for (x, y) in [(x0, y0), (x0 + KART, y0), (x0, y0 + KART), (x0 + KART, y0 + KART)]:
    dx = -1 if x == x0 else 1; dy = -1 if y == y0 else 1
    c.line(x + dx * 2 * mm, y, x + dx * 8 * mm, y)
    c.line(x, y + dy * 2 * mm, x, y + dy * 8 * mm)
c.setFont(FONT, 7.5); c.setFillColor(HexColor("#8a8a8a"))
c.drawCentredString(W / 2, y0 - 14 * mm, "Yazdırırken ölçek: %100 (\"sayfaya sığdır\" kapalı). Kart 6 x 6 cm; işaretlerden kes.")
c.showPage(); c.save()

# PNG: PDF'ten 1200 dpi
import pymupdf
d = pymupdf.open(P("kart-6x6cm.pdf"))
d[0].get_pixmap(dpi=1200, alpha=False).save(P("kart-6x6cm.png"))
d.close()

# ── 3) doğrulama: her çıktı okunuyor mu? ──
time.sleep(10)  # ağ diski: yazılanı biraz sonra tekrar oku


def coz(img, ad):
    sonuc = zxingcpp.read_barcodes(img.convert("L"))
    metin = [r.text for r in sonuc if r.format == zxingcpp.BarcodeFormat.QRCode]
    ok = metin == [URL]
    print(f"  {'OK ' if ok else 'HATA'} {ad}: {metin}")
    return ok


def pdf_resim(yol, dpi):
    d = pymupdf.open(yol); pm = d[0].get_pixmap(dpi=dpi, alpha=False)
    im = Image.frombytes("RGB", (pm.width, pm.height), pm.samples); d.close(); return im


import cairosvg
print("Doğrulama:")
sonuclar = []
sonuclar.append(coz(Image.open(io.BytesIO(cairosvg.svg2png(url=P("qr.svg"), output_width=800))), "qr.svg (800 px)"))
sonuclar.append(coz(Image.open(P("qr-2400.png")), "qr-2400.png"))
sonuclar.append(coz(Image.open(P("kart-6x6cm.png")), "kart-6x6cm.png"))
for dpi in (600, 150, 72):
    sonuclar.append(coz(pdf_resim(P("kart-6x6cm.pdf"), dpi), f"kart-6x6cm.pdf @ {dpi} dpi"))
sonuclar.append(coz(pdf_resim(P("kart-a4.pdf"), 200), "kart-a4.pdf @ 200 dpi"))
# kötü baskı/kamera benzetimi: bulanık + küçük + hafif döndürülmüş
im = pdf_resim(P("kart-6x6cm.pdf"), 150).filter(ImageFilter.GaussianBlur(1.4)).rotate(7, fillcolor=(240, 232, 220), expand=True)
sonuclar.append(coz(im, "kart (bulanık + 7° dönük, 150 dpi)"))
if not all(sonuclar):
    sys.exit("BAZI ÇIKTILAR OKUNAMADI")
print("Hepsi okundu →", A.cikti)
