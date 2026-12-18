// İnternetsiz yedeği başsız Chrome ile file:// üzerinden dener (sunucu yok, --allow-file-access-from-files yok).
// Kullanım: NODE_PATH=/tmp/pp/node_modules node arac/yedek-dogrula.cjs "<yedek>/3 Ocak.html" [ekran-görüntüsü-klasörü]
const puppeteer = require("puppeteer-core");
const { pathToFileURL } = require("url");
const fs = require("fs");

const giris = process.argv[2];
const SS = process.argv[3] || "/tmp/ss";
fs.mkdirSync(SS, { recursive: true });
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const senaryolar = [
  { ad: "y_geri_sayim", q: "?tarih=2027-01-02", sonra: 2500 },
  { ad: "y_kilitli_bugun", q: "", sonra: 2500 },
  { ad: "y_anilar", q: "?tarih=2027-01-03&adim=anilar", sonra: 6000 },
  { ad: "y_final", q: "?tarih=2027-01-03&adim=final", sonra: 7000 },
  { ad: "y_zarf", q: "?tarih=2027-01-03&sifirla=1", sonra: 3000 },   // sifirla: önceki senaryo finali "görüldü" saymasın (yoksa ana ekran açılır)
];

(async () => {
  const b = await puppeteer.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
  });
  let hataVar = false;
  for (const s of senaryolar) {
    const p = await b.newPage();
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true });
    const hatalar = [];
    p.on("pageerror", (e) => hatalar.push("pageerror: " + e.message));
    p.on("console", (m) => m.type() === "error" && hatalar.push("console: " + m.text()));
    // ERR_ABORTED medya isteklerinde normal (preload "metadata" → "auto" geçişinde tarayıcı isteği yeniler)
    p.on("requestfailed", (r) => { const h = (r.failure() || {}).errorText; if (h === "net::ERR_ABORTED" && /\.(mp3|m4a)$/.test(r.url())) return; hatalar.push("istek: " + r.url().slice(0, 120) + " " + h); });
    await p.goto(pathToFileURL(giris).href + s.q);
    await bekle(2500);
    await p.mouse.click(195, 422); // giriş kapısı: ortaya bir dokunuş
    await bekle(s.sonra);
    const durum = await p.evaluate(() => {
      const a = [...document.querySelectorAll("audio")][0];
      const gorunen = [...document.querySelectorAll(".katman,.panel")].filter((k) => !k.classList.contains("gizli")).map((k) => k.id);
      return {
        gorunen,
        muzik: a ? { src: a.currentSrc.split("/").slice(-3).join("/"), t: +a.currentTime.toFixed(1), ses: +a.volume.toFixed(2), duraklatildi: a.paused } : null,
        fontlar: [...document.fonts].filter((f) => f.status === "loaded").length,
      };
    });
    await p.screenshot({ path: `${SS}/${s.ad}.png` });
    if (hatalar.length) hataVar = true;
    console.log(s.ad, JSON.stringify(durum), hatalar.length ? "\n  HATALAR: " + hatalar.join("\n  ") : "hata yok");
    await p.close();
  }
  await b.close();
  process.exit(hataVar ? 1 : 0);
})();
