// İnternetsiz yedek: siteyi file:// ile (çift tıklayarak) açılabilen bir klasöre çevirir.
// Kullanım: arac/yedek-olustur.sh  (bu dosyayı doğrudan çağırmak için: node arac/yedek-olustur.mjs <kaynak> <çıktı-klasörü>)
//
// Ne yapar?
//  - uygulama.js (ES modülü + three.js) esbuild ile tek bir klasik <script>'e paketlenir:
//    file:// altında <script type="module"> çalışmaz (CORS).
//  - Web Audio (createMediaElementSource) file:// altında sesi susturur (kaynak "başka köken" sayılır).
//    Paketlemede window.AudioContext / webkitAudioContext tanımsız yapılır; kod kendi yedek yoluna
//    (audio.volume) düşer. uygulama.js'e dokunulmaz.
//  - Fotoğraflar (ve CSS'teki fontlar) data: URI olarak gömülür; böylece canvas→WebGL dokuları
//    file:// yüzünden "kirlenmez" (SecurityError).
//  - Müzik ve diğer medya dosyaları "dosyalar/" altına kopyalanır, yolları buna göre düzeltilir.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const [, , KAYNAK, CIKTI, ESBUILD_DIR = "/tmp/esb"] = process.argv;
if (!KAYNAK || !CIKTI) { console.error("kullanım: node yedek-olustur.mjs <kaynak> <çıktı>"); process.exit(1); }
const esbuild = createRequire(path.join(ESBUILD_DIR, "x.js"))("esbuild");

const GIRIS_ADI = "3 Ocak.html";
const DOSYALAR = "dosyalar";
const MIME = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
const RESIM = /\.(svg|png|jpe?g|webp|gif|avif)$/i;
const MEDYA = /\.(mp3|m4a|aac|ogg|oga|wav|flac|mp4|webm|mov)$/i;

const oku = (p) => fs.readFileSync(path.join(KAYNAK, p), "utf8");
const varMi = (p) => { try { return fs.statSync(path.join(KAYNAK, p)).isFile(); } catch { return false; } };
const dataUri = (p) => `data:${MIME[path.extname(p).slice(1).toLowerCase()] || "application/octet-stream"};base64,${fs.readFileSync(path.join(KAYNAK, p)).toString("base64")}`;
const kopyalanan = new Set();
const rapor = { resim: new Set(), medya: new Set(), font: new Set(), eksik: new Set() };

// JS içindeki "foto/1.jpg" gibi göreli yol yazılarını düzelt
function jsYollari(kod) {
  return kod.replace(/(["'`])([^"'`\n\\<>]+?\.(?:svg|png|jpe?g|webp|gif|avif|mp3|m4a|aac|ogg|oga|wav|flac|mp4|webm|mov))\1/gi, (tam, q, p) => {
    if (/^(?:[a-z]+:|\/|#)/i.test(p)) return tam;
    const temiz = p.replace(/^\.\//, "");
    if (!varMi(temiz)) { rapor.eksik.add(temiz); return tam; }
    if (RESIM.test(temiz)) { rapor.resim.add(temiz); return q + dataUri(temiz) + q; }
    if (MEDYA.test(temiz)) { rapor.medya.add(temiz); kopyalanan.add(temiz); return q + `${DOSYALAR}/${temiz}` + q; }
    return tam;
  });
}
// CSS içindeki url(...) → data: URI (fontlar, resimler)
function cssYollari(css, cssKlasor = "") {
  return css.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (tam, q, p) => {
    if (/^(?:[a-z]+:|#)/i.test(p)) return tam;
    const temiz = path.posix.normalize(path.posix.join(cssKlasor, p));
    if (!varMi(temiz)) { rapor.eksik.add(temiz); return tam; }
    (/\.(woff2?|ttf|otf)$/i.test(temiz) ? rapor.font : rapor.resim).add(temiz);
    return `url("${dataUri(temiz)}")`;
  });
}

fs.rmSync(CIKTI, { recursive: true, force: true });
fs.mkdirSync(path.join(CIKTI, DOSYALAR), { recursive: true });

let html = oku("index.html");

// 1) stil dosyalarını HTML'e göm
html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, (tam, href) => {
  if (/^[a-z]+:/i.test(href) || !varMi(href)) return tam;
  const css = cssYollari(oku(href), path.posix.dirname(href) === "." ? "" : path.posix.dirname(href));
  return `<style>/* ${href} */\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>`;
});

// 2) betikler: klasikler kopyalanır (yollar düzeltilerek), modüller paketlenir
const tmp = fs.mkdtempSync("/tmp/yedek-paket-");
const betikler = [];
for (const m of html.matchAll(/<script([^>]*)\ssrc="([^"]+)"([^>]*)><\/script>/g)) betikler.push(m);
for (const m of betikler) {
  const [tam, once, src, sonra] = m;
  const modulMu = /type="module"/.test(once + sonra);
  const hedefAd = src.replace(/^\.\//, "");
  let kod;
  if (modulMu) {
    // yol düzeltmeli kopyalar tmp'de: modülün import ettiği göreli dosyalar oradan çözülür
    const kopyala = (p) => {
      const h = path.join(tmp, p); fs.mkdirSync(path.dirname(h), { recursive: true });
      fs.writeFileSync(h, /\.m?js$/.test(p) ? jsYollari(oku(p)) : fs.readFileSync(path.join(KAYNAK, p)));
    };
    const gez = (p) => {
      kopyala(p);
      for (const im of oku(p).matchAll(/(?:import|export)[^'"]*?from\s*["'](\.[^"']+)["']|import\s*["'](\.[^"']+)["']/g)) {
        const alt = path.posix.normalize(path.posix.join(path.posix.dirname(p), im[1] || im[2]));
        if (!fs.existsSync(path.join(tmp, alt))) gez(alt);
      }
    };
    gez(hedefAd);
    const r = await esbuild.build({
      entryPoints: [path.join(tmp, hedefAd)], bundle: true, format: "iife", minify: true, write: false,
      target: "es2020", charset: "utf8", legalComments: "eof",
      banner: { js: '"use strict";' },
      // file:// altında Web Audio sesi susturur → kod audio.volume yoluna düşsün
      define: { "window.AudioContext": "undefined", "window.webkitAudioContext": "undefined" },
      logLevel: "warning",
    });
    kod = r.outputFiles[0].text;
  } else {
    kod = jsYollari(oku(hedefAd));
  }
  const cikAd = `${DOSYALAR}/${hedefAd.replace(/\//g, "-")}`;
  fs.writeFileSync(path.join(CIKTI, cikAd), kod);
  html = html.replace(tam, `<script src="${cikAd}"></script>`);
}
fs.rmSync(tmp, { recursive: true, force: true });

// 3) HTML'deki diğer göreli resim/medya yolları (varsa)
html = html.replace(/(src|href|poster)="([^"]+)"/g, (tam, a, p) => {
  if (/^(?:[a-z]+:|#|\/)/i.test(p) || p.startsWith(DOSYALAR + "/") || !varMi(p)) return tam;
  if (RESIM.test(p)) { rapor.resim.add(p); return `${a}="${dataUri(p)}"`; }
  if (MEDYA.test(p)) { rapor.medya.add(p); kopyalanan.add(p); return `${a}="${DOSYALAR}/${p}"`; }
  return tam;
});
html = html.replace("<head>", "<head>\n<!-- internetsiz yedek: arac/yedek-olustur.sh ile üretildi -->");
fs.writeFileSync(path.join(CIKTI, GIRIS_ADI), html);

// 4) medya dosyalarını kopyala
for (const p of kopyalanan) {
  const h = path.join(CIKTI, DOSYALAR, p); fs.mkdirSync(path.dirname(h), { recursive: true });
  fs.copyFileSync(path.join(KAYNAK, p), h);
}
// lisans notları
for (const p of ["lib/three-LICENSE"]) if (varMi(p)) fs.copyFileSync(path.join(KAYNAK, p), path.join(CIKTI, DOSYALAR, path.basename(p)));

console.log(`gömülen resim: ${rapor.resim.size}, font: ${rapor.font.size}, kopyalanan medya: ${rapor.medya.size}`);
if (rapor.eksik.size) console.log("UYARI, bulunamayan dosyalar:", [...rapor.eksik].join(", "));
