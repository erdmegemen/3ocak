(function () {
  const C = window.ICERIK;
  const $ = (id) => document.getElementById(id);
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

  // Test için: adresin sonuna ?tarih=2027-01-03 eklersen o günmüş gibi açılır.
  const p = new URLSearchParams(location.search).get("tarih");
  const fark = p ? new Date(p + (p.length <= 10 ? "T21:00:00+03:00" : "")).getTime() - Date.now() : 0;
  const simdi = () => Date.now() + fark;
  const acilis = new Date(C.acilis).getTime();

  // ── yıldızlar ──
  const cv = $("yildizlar"), ctx = cv.getContext("2d");
  let yildiz = [];
  function boyutla() {
    const d = window.devicePixelRatio || 1;
    cv.width = innerWidth * d; cv.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    yildiz = Array.from({ length: Math.round((innerWidth * innerHeight) / 5000) }, () => ({
      x: Math.random() * innerWidth, y: Math.random() * innerHeight,
      r: Math.random() * 1.3 + 0.2, f: Math.random() * 6.28, h: Math.random() * 0.002 + 0.0005,
    }));
  }
  function ciz(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of yildiz) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.f + t * s.h));
      ctx.fillStyle = "#fff8e7"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.fill();
    }
    requestAnimationFrame(ciz);
  }
  addEventListener("resize", boyutla); boyutla(); requestAnimationFrame(ciz);

  // ── ekran geçişleri ──
  let aktif = null;
  async function goster(id) {
    if (aktif) { aktif.classList.add("gizli"); await bekle(900); }
    aktif = $(id); aktif.classList.remove("gizli");
  }

  const polaroid = (f) => {
    const el = document.createElement("figure");
    el.className = "polaroid";
    el.innerHTML = `<img alt="" loading="lazy"><figcaption></figcaption>`;
    el.querySelector("img").src = f.foto;
    el.querySelector("figcaption").textContent = f.not || f.yazi || "";
    if (f.tarih && f.not) { const s = document.createElement("small"); s.textContent = f.tarih; el.querySelector("figcaption").append(s); }
    return el;
  };

  // ── dokununca kalpler ──
  const RENK = ["#d98a94", "#e9c88b", "#f2b5c0", "#c9516a", "#fbf5ea"];
  const SEKIL = ["♥", "♥", "♥", "❤", "✦"];
  const ANAHTAR = "3ocak-kalp";
  let toplam = +(localStorage.getItem(ANAHTAR) || 0);
  const notlar = (C.gizliNotlar || []).slice().sort((a, b) => a.sayi - b.sayi);
  let notZaman;
  function notGoster(yazi) {
    const n = $("not"); n.textContent = yazi; n.classList.add("gor");
    clearTimeout(notZaman); notZaman = setTimeout(() => n.classList.remove("gor"), 3800);
  }
  function kalpPatlat(x, y, adet) {
    const h = document.createElement("span"); h.className = "halka";
    h.style.left = x + "px"; h.style.top = y + "px"; document.body.append(h); setTimeout(() => h.remove(), 800);
    for (let i = 0; i < adet; i++) {
      const k = document.createElement("span"); k.className = "pk";
      k.textContent = SEKIL[(Math.random() * SEKIL.length) | 0];
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 140;
      k.style.left = x + "px"; k.style.top = y + "px";
      k.style.color = RENK[(Math.random() * RENK.length) | 0];
      k.style.fontSize = 12 + Math.random() * 22 + "px";
      k.style.setProperty("--x", Math.cos(a) * d + "px");
      k.style.setProperty("--y", Math.sin(a) * d - 40 + "px");
      k.style.setProperty("--r", Math.random() * 120 - 60 + "deg");
      k.style.setProperty("--t", 0.9 + Math.random() * 0.8 + "s");
      document.body.append(k); setTimeout(() => k.remove(), 1800);
    }
  }
  function sayacGuncelle() { $("kalpSayi").textContent = toplam; }
  sayacGuncelle();
  let sonDokunma = 0;
  document.addEventListener("pointerdown", (e) => {
    const t = performance.now(); if (t - sonDokunma < 60) return; sonDokunma = t;
    const buyuk = e.target.closest && e.target.closest(".polaroid, .zarf");
    kalpPatlat(e.clientX, e.clientY, buyuk ? 8 : 12 + ((Math.random() * 6) | 0));
    if (aktif && aktif.id === "bekle") {
      toplam++; localStorage.setItem(ANAHTAR, toplam); sayacGuncelle();
      const s = $("kalpSayac"); s.classList.remove("gizli"); s.classList.add("pit"); setTimeout(() => s.classList.remove("pit"), 200);
      const n = notlar.find((n) => n.sayi === toplam); if (n) notGoster(n.yazi);
    }
  });
  // ara sıra kayan yıldız
  (function kayanYildiz() {
    const s = document.createElement("span"); s.className = "kayan";
    const a = 20 + Math.random() * 25;
    s.style.left = Math.random() * innerWidth * 0.7 + "px"; s.style.top = Math.random() * innerHeight * 0.4 + "px";
    s.style.setProperty("--a", a + "deg");
    s.style.setProperty("--dx", Math.cos(a * Math.PI / 180) * 300 + "px");
    s.style.setProperty("--dy", Math.sin(a * Math.PI / 180) * 300 + "px");
    document.body.append(s); setTimeout(() => s.remove(), 1200);
    setTimeout(kayanYildiz, 5000 + Math.random() * 9000);
  })();

  // ── 1) geri sayım ──
  function geriSayim() {
    $("bekleBaslik").textContent = C.bekleme.baslik;
    $("bekleAlt").textContent = C.bekleme.alt;
    $("dokunYazi").textContent = C.bekleme.dokun || "";
    if (toplam) $("kalpSayac").classList.remove("gizli");
    const ip = $("ipuclari");
    C.ipuclari.filter((i) => new Date(i.tarih).getTime() <= simdi()).forEach((i) => ip.append(polaroid(i)));
    goster("bekle");
    const iki = (n) => String(n).padStart(2, "0");
    const t = setInterval(() => {
      const k = acilis - simdi();
      if (k <= 0) { clearInterval(t); $("kalpSayac").classList.add("gizli"); zarf(); return; }
      $("gun").textContent = Math.floor(k / 864e5);
      $("saat").textContent = iki(Math.floor(k / 36e5) % 24);
      $("dk").textContent = iki(Math.floor(k / 6e4) % 60);
      $("sn").textContent = iki(Math.floor(k / 1e3) % 60);
    }, 250);
  }

  // ── müzik ──
  const ses = $("muzik"), btn = $("muzikBtn");
  ses.src = C.sarki;
  ses.addEventListener("error", () => btn.remove());
  btn.onclick = () => { ses.paused ? ses.play() : ses.pause(); };
  ses.onplay = () => btn.classList.remove("kapali");
  ses.onpause = () => btn.classList.add("kapali");

  // ── 2) zarf ──
  function zarf() {
    $("zarfHitap").textContent = C.hitap;
    $("zarfYazi").textContent = C.zarf;
    goster("zarfEkran");
    $("zarf").addEventListener("click", async function () {
      if (this.classList.contains("acik")) return;
      this.classList.add("acik");
      ses.volume = 0; ses.play().then(() => { btn.classList.remove("gizli"); yukselt(); }).catch(() => {});
      await bekle(2600);
      giris();
    });
  }
  function yukselt() {
    const i = setInterval(() => { ses.volume = Math.min(1, ses.volume + 0.05); if (ses.volume >= 1) clearInterval(i); }, 150);
  }

  // ── 3) giriş cümleleri ──
  async function giris() {
    const k = $("girisSatirlar");
    C.giris.forEach((s) => { const p = document.createElement("p"); p.className = "el"; p.textContent = s; k.append(p); });
    await goster("girisEkran");
    for (const p of k.children) { p.classList.add("gor"); await bekle(2800); }
    await bekle(1500);
    fotolar();
  }

  // ── 4) fotoğraf destesi ──
  function fotolar() {
    const d = $("deste");
    const kartlar = C.fotograflar.map((f, i) => {
      const el = polaroid(f);
      el.style.zIndex = C.fotograflar.length - i;
      el.style.transform = `rotate(${(Math.random() * 10 - 5).toFixed(1)}deg)`;
      d.append(el);
      return el;
    });
    let sira = 0, x0 = null;
    const ilerle = (yon) => {
      const k = kartlar[sira]; if (!k) return;
      k.style.transform = `translateX(${yon * 120}vw) rotate(${yon * 25}deg)`;
      k.classList.add("gitti");
      $("fotoIpucu").style.opacity = 0;
      if (++sira === kartlar.length) setTimeout(mektup, 1200);
    };
    d.addEventListener("pointerdown", (e) => (x0 = e.clientX));
    d.addEventListener("pointerup", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      ilerle(dx < -30 ? -1 : 1);
    });
    goster("fotoEkran");
  }

  // ── 5) mektup ──
  async function mektup() {
    const m = $("mektup");
    C.mektup.forEach((s) => { const p = document.createElement("p"); p.textContent = s; m.append(p); });
    const imza = document.createElement("p"); imza.className = "imza"; imza.textContent = C.imza; m.append(imza);
    const b = document.createElement("button"); b.className = "devam"; b.textContent = "devam ›"; m.append(b);
    await goster("mektupEkran");
    for (const p of m.querySelectorAll("p")) { p.classList.add("gor"); p.scrollIntoView({ behavior: "smooth", block: "nearest" }); await bekle(1900); }
    b.classList.add("gor");
    b.onclick = final;
  }

  // ── 6) final ──
  async function final() {
    $("finalYazi").textContent = C.final;
    if (toplam > 0) { const p = document.createElement("p"); p.className = "alt"; p.textContent = `Beklerken bana ${toplam} kalp gönderdin. Hepsini aldım.`; $("finalYazi").after(p); }
    await goster("finalEkran");
    const kalp = () => {
      const k = document.createElement("span");
      k.className = "kalp"; k.textContent = "♥";
      k.style.left = Math.random() * 100 + "vw"; k.style.top = "102vh";
      k.style.fontSize = 12 + Math.random() * 26 + "px";
      k.style.setProperty("--r", Math.random() * 80 - 40 + "deg");
      k.style.animationDuration = 6 + Math.random() * 6 + "s";
      document.body.append(k); setTimeout(() => k.remove(), 13000);
    };
    for (let i = 0; i < 25; i++) setTimeout(kalp, i * 120);
    setInterval(kalp, 700);
    $("tekrar").onclick = () => location.reload();
  }

  simdi() < acilis ? geriSayim() : zarf();
})();
