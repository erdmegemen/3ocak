// Günlük oyunlar ve aşk kuponları
// Yazıların hepsi icerik.js'te (oyunlar + yazilar). Bir oyunu kaldırmak için icerik.js'teki bloğunu silmek yeter.
(function () {
  const C = window.ICERIK, O = C.oyunlar || {};
  const sablon = (s, d = {}) => String(s ?? "").replace(/\{(\w+)\}/g, (_, a) => d[a] ?? "");
  const Y = (k, d) => sablon((C.yazilar || {})[k], d);
  const $ = (id) => document.getElementById(id);
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  // Önizlemede (?tarih=...) kazanılanlar ayrı saklanır, gerçek ziyareti etkilemez.
  // ?sifirla=1 önizlemede sadece önizleme kayıtlarını, önizleme dışında gerçek kayıtları siler.
  const URLP = new URLSearchParams(location.search);
  const ON = URLP.has("tarih") ? "onizleme-" : "";
  // Depolama kapalıysa (gizli sekme, engelli çerezler) localStorage'a dokunmak hata fırlatabilir: oyunlar yine çalışmalı.
  if (URLP.has("sifirla")) try {
    Object.keys(localStorage).filter((k) => (ON ? k.startsWith(ON + "3ocak-") : k.startsWith("3ocak-"))).forEach((k) => localStorage.removeItem(k));
  } catch (e) {}
  const KUPON = ON + "3ocak-kupon", BITTI = ON + "3ocak-oyun", SIR = ON + "3ocak-sir";
  // Saat: gunleriCiz'e verilen simdi() kullanılır; verilmediyse ?tarih=... aynı kuralla okunur.
  const tp = URLP.get("tarih");
  const tFark = tp ? new Date(tp + (tp.length <= 10 ? "T21:00:00+03:00" : "")).getTime() - Date.now() : 0;
  let simdiFn = () => Date.now() + (tFark || 0);
  const oku = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  // En iyi skorlar ("en iyi"): { "hafiza-6": 9, "kalpler-seri": 7, ... }
  const REKOR = ON + "3ocak-rekor";
  const rekorlar = () => { try { const v = JSON.parse(localStorage.getItem(REKOR) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
  const rekorOku = (k) => +rekorlar()[k] || 0;
  const rekorYaz = (k, v) => { const r = rekorlar(); r[k] = v; yaz(REKOR, r); };
  const kalp = (x, y, n) => { try { window.kalpEkran && window.kalpEkran(x, y, n); } catch (e) {} };
  const titre = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const kac = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const merkez = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Büyük fotoğraflar (telefondan 4000 px JPG) HTML'de olduğu gibi kullanılırsa her biri belleğe ~50 MB açılır;
  // hafıza oyununda 6 tanesi birden iPhone'da sekmeyi çökertebilir. Bir kez, sırayla küçültülüp (en uzun kenar `maks`)
  // önbellekten verilir. EXIF yönü tarayıcının çiziminde uygulanır, küçük kopya doğru yönde kaydedilir.
  const kucukler = {};
  let kucukSira = Promise.resolve();
  function resimKucuk(src, maks = 1024) {
    if (!src || /\.svg(\?|#|$)|^data:image\/svg/i.test(src)) return Promise.resolve(src);
    const anahtar = src + "|" + maks;
    if (kucukler[anahtar]) return kucukler[anahtar];
    const is = () => new Promise((r0) => {
      let bitti = false; const r = (u) => { if (!bitti) { bitti = true; clearTimeout(zz); r0(u); } };
      const zz = setTimeout(() => r(src), 15000);                   // ağ takılırsa sıradakiler beklemesin
      const i = new Image();
      i.onload = () => {
        try {
          const w = i.naturalWidth, h = i.naturalHeight, o = Math.min(1, maks / Math.max(w, h));
          if (!w || o > 0.85) return r(src);                       // zaten küçük: olduğu gibi
          const c = document.createElement("canvas"); c.width = Math.round(w * o); c.height = Math.round(h * o);
          const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, c.width, c.height);
          i.onerror = null; i.src = "";                               // büyük çözümlemeyi hemen bırak
          const png = /\.png(\?|#|$)|^data:image\/png/i.test(src);
          c.toBlob((b) => { c.width = c.height = 0; r(b ? URL.createObjectURL(b) : src); }, png ? "image/png" : "image/jpeg", 0.9);
        } catch (e) { r(src); }                                      // ör. başka kökenden gelen resim
      };
      i.onerror = () => r(src);
      i.src = src;
    });
    return (kucukler[anahtar] = kucukSira = kucukSira.then(is, is));   // aynı anda tek çözümleme (bellek tepesi düşük)
  }
  // <img> öğesine küçültülmüş kopyayı koyar
  const resimKoy = (img, src, maks) => resimKucuk(src, maks).then((u) => { img.src = u; });

  // Oyunlar: icerik.js'te bloğu olanlar, tarih sırasıyla.
  const OYUNLAR = { kalpler, yarisma, hafiza, yildiz };
  const IKON = { kalpler: "💗", yarisma: "💭", hafiza: "🃏", yildiz: "✨" };
  const LISTE = Object.keys(OYUNLAR).filter((id) => O[id])
    .map((id) => ({ id, o: O[id], ikon: O[id].ikon || IKON[id], gun: O[id].etiket || ((C.yazilar || {}).gunEtiketleri || {})[id] || "", oyna: OYUNLAR[id] }))
    .sort((a, b) => new Date(a.o.tarih) - new Date(b.o.tarih));

  // ── panel ──
  // Her açılış yeni bir "oturum"dur; panel kapanınca ya da başka bir şey açılınca eski oyunun
  // bekleyen işleri (zamanlayıcı, animasyon) kendiliğinden durur.
  const panel = $("oyunPanel"), ic = $("oyunIcerik"), panelIc = panel.querySelector(".panel-ic");
  let oturum = 0, acilisAni = 0, arkadanBasti = false;
  function panelAc(baslik, tur) {
    oturum++; acilisAni = performance.now();
    ic.innerHTML = ""; ic.className = tur ? "oyun-" + tur : "";
    if (baslik) ic.append(el("h2", "panel-baslik", kac(baslik)));
    panel.classList.remove("gizli");
    panelIc.scrollTop = 0;
    return ic;
  }
  function oturumAc(baslik, tur) {
    const p = panelAc(baslik, tur), no = oturum;
    return { p, canli: () => no === oturum && !panel.classList.contains("gizli") };
  }
  function panelKapat() {
    if (panel.classList.contains("gizli")) return;
    oturum++; panel.classList.add("gizli");
    window.OYUN.kapaninca && window.OYUN.kapaninca();
  }
  $("oyunKapat").onclick = panelKapat;
  // Boşluğa dokununca kapanır; ama çift dokunuşun ikinci yarısı ya da içeriden kaydırma kapatmaz.
  panel.addEventListener("pointerdown", (e) => { arkadanBasti = e.target === panel; });
  panel.addEventListener("click", (e) => { if (e.target === panel && arkadanBasti && performance.now() - acilisAni > 450) panelKapat(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") panelKapat(); });

  // Panelin üstünde uçuşan küçük kalpler (hafif, sadece CSS)
  function kutlama(adet = 22) {
    if (azHareket) return;
    const k = el("div", "kutlama");
    for (let i = 0; i < adet; i++) {
      const s = el("span", "", Math.random() < 0.25 ? "✦" : "♥");
      s.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.7).toFixed(2)}s;--x:${((Math.random() - 0.5) * 120) | 0}px;--r:${((Math.random() - 0.5) * 80) | 0}deg;--s:${(0.7 + Math.random() * 0.9).toFixed(2)};--c:${Math.random() < 0.5 ? "#e8a0ad" : Math.random() < 0.5 ? "#f0d29a" : "#ff8fab"}`;
      k.append(s);
    }
    document.body.append(k);
    setTimeout(() => k.remove(), 3400);
  }
  const kalpYagmuru = () => { for (let i = 0; i < 6; i++) setTimeout(() => kalp(Math.random() * innerWidth, innerHeight * (0.3 + Math.random() * 0.4), 10), i * 160); };

  // ── günler ──
  function gunleriCiz(simdi, kutu) {
    if (typeof simdi === "function") simdiFn = simdi; else simdi = simdiFn;
    const ciz = () => {
      kutu.innerHTML = "";
      const bitti = oku(BITTI);
      LISTE.forEach((g) => {
        const acik = new Date(g.o.tarih).getTime() <= simdi(), tamam = bitti.includes(g.id);
        const b = el("button", "gun" + (acik ? "" : " kilit") + (tamam ? " tamam" : ""));
        b.innerHTML = `<span class="gun-ikon">${acik ? (tamam ? "✓" : kac(g.ikon)) : "🔒"}</span><span class="gun-ad">${kac(g.gun)}</span>`;
        b.onclick = () => {
          if (!panel.classList.contains("gizli")) return;
          if (!acik) { const [x, y] = merkez(b); kalp(x, y, 4); titre(10); window.notGoster && window.notGoster(Y("kilitliOyun", { gun: g.gun })); return; }
          titre(8);
          g.oyna(g.o, bitirici(g.id));
        };
        kutu.append(b);
      });
      if (oku(KUPON).length) {
        const k = el("button", "gun kupon-btn", `<span class="gun-ikon">🎟️</span><span class="gun-ad">${kac(Y("kuponlarButonu"))}</span>`);
        k.setAttribute("aria-label", Y("kuponlarButonu"));
        k.onclick = () => panel.classList.contains("gizli") && kuponlariGoster(); kutu.append(k);
      }
      if (SIRLAR.length) {
        const s = el("button", "gun sir-btn" + (oku(SIR).length ? " acilmis" : ""), `<span class="gun-ikon">🗝️</span><span class="gun-ad">${kac(Y("sirButonu"))}</span>`);
        s.setAttribute("aria-label", Y("sirButonu"));
        s.onclick = () => { if (!panel.classList.contains("gizli")) return; titre(8); sirlarPaneli(); };
        kutu.append(s);
      }
      // Çok çip varsa dar ekranda düzenli iki sıra: üstte oyunlar, altta kuponlar ve şifre.
      const ek = kutu.querySelector(".kupon-btn, .sir-btn");
      if (ek && kutu.children.length > 4) ek.before(el("i", "gun-kir"));
    };
    ciz();
    window.OYUN.yenile = ciz;
    setInterval(ciz, 30000);
  }

  // ── kupon ──
  const oyunBul = (id) => LISTE.find((g) => g.id === id);
  // Kazanma anında kayıt: "kuponunu al"a basmadan panel kapansa (boşluğa dokunma, 20.00'de otomatik kapanış) da
  // oyun ✓ ve kupon kaybolmasın. ilk mi bilgisi saklanır ki kupon ekranı yine "ilk kez" gibi açılsın.
  const onKayit = {};
  function kaydet(id) {
    const g = oyunBul(id); if (!g || id in onKayit) return;
    onKayit[id] = !oku(BITTI).includes(id);
    if (onKayit[id]) { const b = oku(BITTI); b.push(id); yaz(BITTI, b); }
    if (g.o.kupon && !oku(KUPON).find((x) => x.id === id)) { const k = oku(KUPON); k.push({ id, ...g.o.kupon }); yaz(KUPON, k); }
    window.OYUN.yenile && window.OYUN.yenile();
    acilisAni = performance.now() + 1100;    // kazanınca hızlı dokunuşlar boşluğa düşüp paneli kapatmasın
  }
  function bitirici(id) { const f = () => kazan(id); f.kaydet = () => kaydet(id); return f; }
  async function kazan(id) {
    const g = oyunBul(id); if (!g) return;
    const kupon = g.o.kupon;
    const ilk = id in onKayit ? onKayit[id] : !oku(BITTI).includes(id);
    delete onKayit[id];
    if (ilk) { const b = oku(BITTI); b.push(id); yaz(BITTI, b); }
    if (kupon && !oku(KUPON).find((x) => x.id === id)) { const k = oku(KUPON); k.push({ id, ...kupon }); yaz(KUPON, k); }
    window.OYUN.yenile && window.OYUN.yenile();
    const no = Math.max(1, oku(KUPON).findIndex((x) => x.id === id) + 1);
    if (!kupon) return panelKapat();

    if (!ilk) {
      // Tekrar oynandı: kupon zaten var, yenisi verilmez.
      const S = oturumAc(null, "kupon");
      S.p.append(el("p", "kazandin kucuk", kac(Y("kuponZaten"))));
      const k = kuponKart(kupon, no); k.classList.add("damgali", "sabit"); S.p.append(k);
      const u = kullanimi(id); if (u) kullanildiDamga(k, u.t);
      const btn = el("div", "btn-sira");
      const tekrar = el("button", "ince-btn", kac(Y("tekrarOyna"))); tekrar.onclick = () => g.oyna(g.o, bitirici(id));
      const tamam = el("button", "ince-btn altin", kac(Y("kuponTamam"))); tamam.onclick = panelKapat;
      btn.append(tekrar, tamam); S.p.append(btn);
      return;
    }

    const S = oturumAc(null, "kupon");
    S.p.append(el("p", "kazandin", kac(Y("kuponKazandin"))));
    const sahne = el("div", "bilet-sahne"); S.p.append(sahne);
    const kart = kuponKart(kupon, no); sahne.append(kart);
    const sargi = el("button", "sargi");
    sargi.setAttribute("aria-label", Y("kuponAcIpucu"));
    sargi.innerHTML = `<span class="yari sol"></span><span class="yari sag"></span><span class="sargi-muhur">♥</span><em>${kac(Y("kuponAcIpucu"))}</em>`;
    const [solK, sagK] = yirtikKenar();
    sargi.querySelector(".sol").style.clipPath = solK; sargi.querySelector(".sag").style.clipPath = sagK;
    sahne.append(sargi);
    const alt = el("p", "panel-alt sonra", kac(Y("kuponKaydedildi"))); S.p.append(alt);
    const t = el("button", "ince-btn altin sonra", kac(Y("kuponTamam"))); t.onclick = panelKapat; S.p.append(t);
    kutlama(16); kalpYagmuru(); titre([30, 50, 30]);

    let acildi = false;
    sargi.onclick = async () => {
      if (acildi) return; acildi = true;
      sargi.classList.add("yirt"); titre(20);
      await bekle(520); if (!S.canli()) return;
      kart.classList.add("damgali");
      await bekle(330); if (!S.canli()) return;
      titre([45, 30, 20]);
      const [x, y] = merkez(kart); kalp(x, y, 16); kutlama(24);
      await bekle(500); if (!S.canli()) return;
      sargi.remove();
      alt.classList.add("gor"); t.classList.add("gor");
    };
  }
  // Ortadan zikzak yırtılan sargı için iki yarının kesim çizgileri
  function yirtikKenar() {
    const adim = 9, d = [];
    for (let i = 0; i <= adim; i++) d.push([i % 2 ? 46 : 54, (i / adim) * 100]);
    const kenar = d.map(([x, y]) => `${x}% ${y.toFixed(1)}%`);
    return [`polygon(0 0, ${kenar.join(", ")}, 0 100%)`, `polygon(100% 0, ${kenar.join(", ")}, 100% 100%)`];
  }
  function kuponKart(k, no) {
    const d = el("div", "kupon");
    d.innerHTML =
      `<div class="kupon-ikon">${kac(k.ikon || "♥")}</div>` +
      `<div class="kupon-yazi"><b>${kac(k.baslik)}</b><span>${kac(k.alt || "")}</span></div>` +
      `<div class="kupon-kocan"><small>${kac(Y("kuponDamga"))}</small><i>${kac(Y("kuponNo", { no }))}</i></div>` +
      `<div class="kupon-muhur"><span>${kac(Y("kuponMuhur"))}</span></div>`;
    return d;
  }
  // ── kupon cüzdanı ──
  // Kullanılan kuponlar ayrı saklanır: [{ id, t }] (t: kullanıldığı an). Kupon listesine dokunulmaz.
  const KULLAN = ON + "3ocak-kupon-kullanildi";
  const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const trTarih = (t) => {
    // Türkiye saatiyle "5 Ocak" (cihazın saat dilimi ne olursa olsun)
    const d = new Date(+t + 3 * 3600e3);
    return isNaN(d) ? "" : d.getUTCDate() + " " + AYLAR[d.getUTCMonth()];
  };
  const kullanimi = (id) => oku(KULLAN).find((x) => x && x.id === id);
  const kullanildiYaz = (id, t) => { const l = oku(KULLAN).filter((x) => x && x.id !== id); if (t) l.push({ id, t }); yaz(KULLAN, l); };
  // Kupona "KULLANILDI · 5 Ocak" kauçuk damgası
  function kullanildiDamga(kart, t, canli) {
    kart.querySelectorAll(".kupon-kullanildi").forEach((x) => x.remove());
    kart.classList.toggle("kullanildi", !!t);
    if (!t) return;
    const d = el("div", "kupon-kullanildi" + (canli ? " yeni" : ""), `<span><b>${kac(Y("kuponKullanildi"))}</b><small>${kac(trTarih(t))}</small></span>`);
    d.setAttribute("aria-hidden", "true");
    kart.append(d);
  }
  const kuponEtiket = (x, no) => {
    const k = kullanimi(x.id);
    return k ? Y("kuponAriaKullanildi", { baslik: x.baslik, no, tarih: trTarih(k.t) }) : Y("kuponAria", { baslik: x.baslik, no });
  };
  function kuponlariGoster(geri, odakId) {
    const S = oturumAc(Y("kuponlarBaslik"), "kuponlar");
    const k = oku(KUPON);
    if (!k.length) {
      const bos = el("div", "kupon-bos");
      bos.append(el("div", "kupon-liste"), el("p", "panel-alt", kac(Y("kuponYok"))));
      bos.firstChild.setAttribute("aria-hidden", "true");
      if (Y("kuponYokAlt")) bos.append(el("p", "panel-alt kucuk", kac(Y("kuponYokAlt"))));
      S.p.append(bos);
    }
    const liste = el("div", "kupon-liste");
    if (k.length) S.p.append(liste);
    // Kullanılmamışlar üstte (kazanma sırasıyla), kullanılanlar altta (kullanma sırasıyla). № hep kazanma sırası.
    const sirali = k.map((x, i) => ({ x, no: i + 1, u: kullanimi(x.id) }))
      .sort((a, b) => (!!a.u - !!b.u) || (a.u && b.u ? a.u.t - b.u.t : a.no - b.no));
    let odak = null;
    sirali.forEach(({ x, no, u }, i) => {
      const c = kuponKart(x, no); c.classList.add("damgali", "sabit", "secilir"); c.style.setProperty("--i", i);
      if (u) kullanildiDamga(c, u.t);
      c.setAttribute("role", "button"); c.tabIndex = 0;
      c.setAttribute("aria-label", kuponEtiket(x, no));
      const ac = () => { if (!S.canli()) return; titre(8); kuponOdak(x, no, geri); };
      c.onclick = ac;
      c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ac(); } };
      if (odakId && odakId === x.id) odak = c;
      liste.append(c);
    });
    if (k.length) S.p.append(el("p", "panel-alt", kac(Y("kuponDokunIpucu") || Y("kuponKullan"))));
    if (typeof geri === "function") { const g = el("button", "ince-btn", kac(Y("geri"))); g.onclick = geri; S.p.append(g); }
    if (odak) requestAnimationFrame(() => { try { odak.focus({ preventScroll: true }); } catch (e) {} odak.scrollIntoView({ block: "nearest" }); });
  }
  // Tek kupon, büyük: ekran görüntüsü almaya uygun. "kullandım" → "emin misin?" → damga. "geri al" ile geri alınır.
  function kuponOdak(x, no, geri) {
    const S = oturumAc(Y("kuponlarBaslik"), "kupon-odak");
    const sahne = el("div", "kupon-odak-sahne"); S.p.append(sahne);
    const kart = kuponKart(x, no); kart.classList.add("damgali", "sabit"); sahne.append(kart);
    kart.setAttribute("role", "img");
    const ipucu = el("p", "panel-alt kupon-odak-ipucu"); S.p.append(ipucu);
    const durum = el("p", "gizli-yazi"); durum.setAttribute("aria-live", "polite"); S.p.append(durum);
    const sira = el("div", "btn-sira kupon-odak-btn"); S.p.append(sira);
    const ana = el("button", "ince-btn altin"), don = el("button", "ince-btn", kac(Y("kuponlaraDon") || Y("geri")));
    don.onclick = () => kuponlariGoster(geri, x.id);
    sira.append(ana, don);
    let eminMi = false, eminZaman = null;
    const ciz = (canli) => {
      const u = kullanimi(x.id);
      kullanildiDamga(kart, u && u.t, canli);
      kart.setAttribute("aria-label", kuponEtiket(x, no));
      ipucu.textContent = u ? Y("kuponKullanildiNot", { tarih: trTarih(u.t) }) : Y("kuponKullan");
      ana.textContent = u ? Y("kuponGeriAl") : Y("kuponKullandim");
      ana.classList.toggle("altin", !u); ana.classList.remove("emin");
      ana.removeAttribute("aria-describedby");
      eminMi = false; clearTimeout(eminZaman);
    };
    ana.onclick = () => {
      if (!S.canli()) return;
      const u = kullanimi(x.id);
      if (u) {                                    // yanlışlıkla basıldıysa: geri al
        kullanildiYaz(x.id, 0); titre(10); ciz(false);
        durum.textContent = Y("kuponGeriAlindi"); return;
      }
      if (!eminMi) {                              // ilk dokunuş: onay iste
        eminMi = true; titre(8);
        ana.textContent = Y("kuponEmin"); ana.classList.add("emin");
        eminZaman = setTimeout(() => { if (S.canli() && eminMi) ciz(false); }, 4000);
        return;
      }
      kullanildiYaz(x.id, simdiFn()); ciz(true);
      titre([40, 30, 20]);
      const [px, py] = merkez(kart); kalp(px, py, 8);
      durum.textContent = Y("kuponKullanildiNot", { tarih: trTarih(kullanimi(x.id).t) });
    };
    ciz(false);
    requestAnimationFrame(() => { try { ana.focus({ preventScroll: true }); } catch (e) {} });
  }
  function kuponButonu(S, bitir) {
    if (bitir && bitir.kaydet) bitir.kaydet();
    const b = el("button", "ince-btn altin parla", kac(Y("kuponunuAl")));
    let basti = false;
    b.onclick = () => { if (basti || !S.canli()) return; basti = true; bitir(); };
    return b;
  }

  // ── 1) bilgi yarışması ──
  async function yarisma(o, bitir) {
    const S = oturumAc(o.baslik, "yarisma");
    const govde = el("div", "yarisma"); S.p.append(govde);
    const ilerleme = el("div", "ilerleme"); govde.append(ilerleme);
    const noktalar = o.sorular.map(() => ilerleme.appendChild(el("span")));
    const sahne = el("div", "soru-sahne"); govde.append(sahne);
    let ilkSeferde = 0, sonYanlis = -1;
    const bilinen = [];   // her soru ilk denemede bilindi mi (ilerleme noktaları için)

    for (let i = 0; i < o.sorular.length; i++) {
      const s = o.sorular[i];
      noktalar.forEach((n, j) => (n.className = j < i ? (bilinen[j] ? "dolu" : "kacti") : j === i ? "simdi" : ""));
      const kutu = el("div", "soru-kutu"); sahne.append(kutu);
      if (Y("yarismaSoru")) kutu.append(el("p", "soru-no", kac(Y("yarismaSoru", { n: i + 1, toplam: o.sorular.length }))));
      kutu.append(el("p", "soru", kac(s.soru)));
      const sec = el("div", "secenekler"); kutu.append(sec);
      const tepki = el("p", "tepki"); kutu.append(tepki);
      const devamBtn = el("button", "ince-btn altin devam sonra", kac(Y(i === o.sorular.length - 1 ? "yarismaSonucuGor" : "yarismaSiradaki")));
      kutu.append(devamBtn);
      let yanlisVar = false, cozuldu = false, yanlisSay = 0;
      await new Promise((devam) => {
        s.secenekler.forEach((t, j) => {
          const b = el("button", "secenek", kac(t)); b.style.setProperty("--i", j);
          b.onclick = () => {
            if (cozuldu || b.disabled) return;
            const [x, y] = merkez(b);
            if (j === s.dogru) {
              cozuldu = true; if (!yanlisVar) ilkSeferde++;
              bilinen[i] = !yanlisVar;
              b.classList.remove("ipucu"); b.classList.add("dogru"); kalp(x, y, yanlisVar ? 10 : 16); titre(yanlisVar ? 20 : [20, 30, 30]);
              noktalar[i].className = yanlisVar ? "simdi kacti" : "simdi dolu";
              sec.querySelectorAll("button").forEach((x) => { x.disabled = true; if (x !== b) x.classList.add("solgun"); });
              tepki.textContent = s.not || Y("yarismaDogruVarsayilan"); tepki.className = "tepki gor dogru-tepki";
              setTimeout(() => devamBtn.classList.add("gor"), 650);
              devamBtn.onclick = () => { devamBtn.onclick = null; titre(8); devam(); };
            } else {
              yanlisVar = true; yanlisSay++;
              b.classList.add("yanlis"); b.disabled = true; titre([15, 30, 15]);
              // İki yanlıştan sonra doğru cevap usulca parlamaya başlar (takılıp kalmasın)
              if (yanlisSay >= 2) { const d = sec.children[s.dogru]; d && setTimeout(() => !cozuldu && S.canli() && d.classList.add("ipucu"), 500); }
              const yl = o.yanlis && o.yanlis.length ? o.yanlis : [""];
              let k; do { k = (Math.random() * yl.length) | 0; } while (yl.length > 1 && k === sonYanlis);
              sonYanlis = k;
              tepki.textContent = yl[k]; tepki.className = "tepki gor";
              void tepki.offsetWidth; tepki.classList.add("sallan");
            }
          };
          sec.append(b);
        });
      });
      if (!S.canli()) return;
      kutu.classList.add("cik");
      await bekle(azHareket ? 0 : 320); if (!S.canli()) return;
      kutu.remove();
    }

    // sonuç ekranı
    noktalar.forEach((n, j) => (n.className = bilinen[j] ? "dolu" : "kacti"));
    const top = o.sorular.length, oran = top ? ilkSeferde / top : 1;
    const satir = (o.sonuclar || []).slice().sort((a, b) => b.oran - a.oran).find((x) => oran >= x.oran);
    const son = el("div", "soru-kutu sonuc");
    son.innerHTML =
      `<div class="skor"><b>${kac(Y("yarismaSkor", { dogru: ilkSeferde, toplam: top }))}</b><small>${kac(Y("yarismaSkorAlt"))}</small></div>` +
      `<div class="skor-kalpler">${o.sorular.map((_, j) => `<span style="--i:${j}">${j < ilkSeferde ? "♥" : "♡"}</span>`).join("")}</div>` +
      `<p class="tepki gor sonuc-yazi">${kac(satir ? satir.yazi : "")}</p>`;
    son.append(kuponButonu(S, bitir));
    sahne.append(son);
    // skor sıfırdan sayarak gelir
    const skorB = son.querySelector(".skor b");
    if (!azHareket && ilkSeferde > 0) {
      let k = 0;
      skorB.textContent = Y("yarismaSkor", { dogru: 0, toplam: top });
      const say = () => { if (!S.canli() || ++k > ilkSeferde) return; skorB.textContent = Y("yarismaSkor", { dogru: k, toplam: top }); titre(6); setTimeout(say, 140); };
      setTimeout(say, 450);
    }
    kutlama(18); titre([20, 40, 20]);
    const [x, y] = merkez(son); kalp(x, y, 18);
  }

  // ── 2) hafıza ──
  // Fotoğraf 4'ten fazlaysa iki mod: kısa (4 çift) ve hepsi. Her modun en az hamlesi "en iyi" olarak saklanır.
  const HMOD = ON + "3ocak-hafiza-mod";
  function hafiza(o, bitir, modSecim) {
    const S = oturumAc(o.baslik, "hafiza");
    const tum = o.fotolar.length;
    const modlar = tum > 4 ? [4, tum] : [tum];
    let mod = modSecim || oku(HMOD)[0];
    if (!modlar.includes(mod)) mod = tum;
    if (modlar.length > 1) {
      const secici = el("div", "hafiza-mod"); S.p.append(secici);
      modlar.forEach((m) => {
        const b = el("button", m === mod ? "secili" : "", kac(Y("hafizaMod", { n: m }) || m));
        b.setAttribute("aria-pressed", m === mod);
        b.onclick = () => { if (m === mod || !S.canli()) return; titre(8); yaz(HMOD, [m]); hafiza(o, bitir, m); };
        secici.append(b);
      });
    }
    const rekorAd = "hafiza-" + mod, enIyi = rekorOku(rekorAd);
    const bilgi = el("div", "hafiza-bilgi");
    bilgi.innerHTML = `<span class="hamle"></span><span class="cift"></span>` + (enIyi && Y("hafizaEnIyi") ? `<span class="eniyi">${kac(Y("hafizaEnIyi", { hamle: enIyi }))}</span>` : "");
    S.p.append(bilgi);
    const ipucuYazi = Y("hafizaBaslangic");
    const ipucu = el("p", "panel-alt hafiza-ipucu", kac(ipucuYazi)); S.p.append(ipucu);
    const izgara = el("div", "hafiza" + (mod < tum ? " az" : "")); S.p.append(izgara);
    const sonuc = el("div", "hafiza-sonuc"); S.p.append(sonuc);
    const top = mod;
    // Kısa modda fotoğraflardan rastgele `mod` tanesi; sonra Fisher–Yates ile adil karıştırma
    const karistir = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const secilen = karistir([...o.fotolar.keys()]).slice(0, top);
    const kartlar = karistir([...secilen, ...secilen]);
    let acik = [], bulunan = 0, hamle = 0, seri = 0, kapatZaman = null, hayirZaman = null, ipucuZaman = null, bitti = false;
    const goruldu = new Set();   // en az bir kez açılmış kartların sırası (neredeyse eşleşme için)
    const yaziGuncelle = () => {
      bilgi.querySelector(".hamle").textContent = Y("hafizaHamle", { hamle });
      bilgi.querySelector(".cift").textContent = Y("hafizaCift", { bulunan, toplam: top });
    };
    yaziGuncelle();
    // Kısa geri bildirim cümlesi ipucu satırında belirir, biraz sonra yerine ilk cümle döner
    const soyle = (t, cls) => {
      if (!t) return;
      clearTimeout(ipucuZaman);
      ipucu.textContent = t; ipucu.className = "panel-alt hafiza-ipucu " + (cls || "");
      void ipucu.offsetWidth; ipucu.classList.add("pit");
      ipucuZaman = setTimeout(() => { if (S.canli() && !bitti) { ipucu.textContent = ipucuYazi; ipucu.className = "panel-alt hafiza-ipucu"; } }, 2200);
    };
    // Eşleşmeyen iki kart açıkken üçüncüye dokunulursa beklemeden kapanır, oyun akıcı kalır.
    const eslesmeyenleriKapat = () => {
      clearTimeout(kapatZaman); clearTimeout(hayirZaman); kapatZaman = hayirZaman = null;
      acik.forEach(({ d }) => d.classList.remove("acik", "hayir"));
      acik = [];
    };
    kartlar.forEach((foto, n) => {
      const d = el("button", "hkart");
      d.style.setProperty("--i", n);
      d.innerHTML = `<div class="hkart-ic"><div class="hkart-arka"><span>♥</span></div><div class="hkart-on"><img alt="" draggable="false"></div></div>`;
      resimKoy(d.querySelector("img"), o.fotolar[foto], 640);
      d.onclick = () => {
        if (bitti || !S.canli()) return;
        if (acik.length === 2) eslesmeyenleriKapat();
        if (d.classList.contains("acik")) return;
        d.classList.add("acik"); acik.push({ d, foto, n }); titre(8);
        if (acik.length < 2) return;
        hamle++; yaziGuncelle();
        const [a, b] = acik;
        if (a.foto === b.foto) {
          acik = [];
          bulunan++; seri++; yaziGuncelle();
          setTimeout(() => { a.d.classList.add("bulundu"); b.d.classList.add("bulundu"); }, 380);
          const [x, y] = merkez(d); kalp(x, y, 12 + Math.min(3, seri) * 2); titre(seri >= 2 ? [20, 30, 30] : 25);
          if (bulunan === top) bitir2();
          else if (seri >= 2) soyle(Y("hafizaSeri", { n: seri }), "seri");
        } else {
          // Neredeyse: açılan kartlardan birinin eşi daha önce görülmüştü
          const esiGoruldu = (k) => kartlar.some((f, i) => f === k.foto && i !== k.n && goruldu.has(i));
          const yakin = esiGoruldu(b) || (esiGoruldu(a) && !goruldu.has(a.n));
          seri = 0;
          hayirZaman = setTimeout(() => { hayirZaman = null; a.d.classList.add("hayir"); b.d.classList.add("hayir"); }, 450);
          kapatZaman = setTimeout(() => { if (S.canli()) eslesmeyenleriKapat(); }, 1250);
          if (yakin) { soyle(Y("hafizaYakin"), "yakin"); titre([8, 40, 8]); }
        }
        goruldu.add(a.n); goruldu.add(b.n);
      };
      izgara.append(d);
    });
    async function bitir2() {
      bitti = true; clearTimeout(ipucuZaman);
      const yeniRekor = !enIyi || hamle < enIyi;
      if (yeniRekor) rekorYaz(rekorAd, hamle);
      await bekle(900); if (!S.canli()) return;
      izgara.classList.add("dalga"); titre([20, 40, 20]); kutlama(18);
      ipucu.remove();
      sonuc.append(el("p", "tepki gor", kac(Y("hafizaBitti", { hamle }))));
      if (enIyi && yeniRekor && Y("yeniRekor")) sonuc.append(el("p", "oyun-istatistik", `<span class="rekor">${kac(Y("yeniRekor"))}</span>`));
      else if (enIyi && Y("hafizaEnIyi")) sonuc.append(el("p", "oyun-istatistik", kac(Y("hafizaEnIyi", { hamle: enIyi }))));
      sonuc.append(kuponButonu(S, bitir));
      sonuc.classList.add("gor");
      requestAnimationFrame(() => sonuc.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }

  // ── 3) yıldızları birleştir ──
  function yildiz(o, bitir) {
    const S = oturumAc(o.baslik, "yildiz");
    const bilgi = el("p", "panel-alt", kac(Y("yildizBaslangic"))); S.p.append(bilgi);
    const kutu = el("div", "yildiz-kutu"); S.p.append(kutu);
    const cv = el("canvas", "yildiz-tuval"); kutu.append(cv);
    const mesaj = el("p", "yildiz-mesaj"); S.p.append(mesaj);
    const altKutu = el("div", "yildiz-alt"); S.p.append(altKutu);

    // Kalp eğrisi üzerinde eşit aralıklı yıldızlar (yakın yıldızlar birbirine karışmasın)
    const n = Math.max(6, Math.min(30, o.yildizSayisi || 14));
    const egri = (t) => ({ x: (16 * Math.pow(Math.sin(t), 3)) / 17, y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 });
    const ornek = [], uz = [0];
    for (let i = 0; i <= 600; i++) ornek.push(egri((i / 600) * Math.PI * 2));
    for (let i = 1; i < ornek.length; i++) uz.push(uz[i - 1] + Math.hypot(ornek[i].x - ornek[i - 1].x, ornek[i].y - ornek[i - 1].y));
    const noktalar = [];
    for (let k = 0, j = 0; k < n; k++) {
      const hedef = (k / n) * uz[uz.length - 1];
      while (uz[j + 1] < hedef) j++;
      noktalar.push({ x: ornek[j].x + (Math.random() - 0.5) * 0.03, y: ornek[j].y + (Math.random() - 0.5) * 0.03 });
    }
    const baglanti = []; // her yıldızın bağlandığı an (animasyon için)
    let sira = 0, bittiAn = 0, W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2), ipucuAn = -9, basili = false, parmak = null;
    const ctx = cv.getContext("2d");
    const ekr = (q) => ({ x: W / 2 + q.x * W * 0.4, y: H * 0.49 + q.y * H * 0.4 });
    // Bağışlayıcı dokunma alanı: yalnız sıradaki yıldız sayıldığı için komşularla karışma derdi yok
    const yaricap = () => Math.max(30, Math.min(W, H) * 0.12);
    function boyut() {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    boyut();
    const ro = window.ResizeObserver ? new ResizeObserver(boyut) : null;
    ro ? ro.observe(cv) : addEventListener("resize", boyut);

    // Parıltı bir kez çizilip tekrar kullanılır (her karede gradyan yaratmaktan ucuz)
    const sprite = document.createElement("canvas"); sprite.width = sprite.height = 64;
    { const g = sprite.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(255,248,230,1)"); r.addColorStop(0.18, "rgba(255,232,190,.9)"); r.addColorStop(0.45, "rgba(240,190,150,.25)"); r.addColorStop(1, "rgba(240,190,150,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
    const arka = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + 0.3, f: Math.random() * 6, h: 0.6 + Math.random() * 1.6 }));
    const kivilcim = [];
    let kayan = null, sonraKayan = 2 + Math.random() * 3;
    const t0 = performance.now();
    const kolay = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

    function kalpYolu() {
      ctx.beginPath();
      noktalar.forEach((q, i) => { const a = ekr(q); i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y); });
      ctx.closePath();
    }
    function ciz(now) {
      if (!S.canli() || !cv.isConnected) { ro && ro.disconnect(); return; }
      requestAnimationFrame(ciz);
      if (!W) return boyut();
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      // arka plan yıldızları
      ctx.fillStyle = "#fff";
      arka.forEach((s) => { ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * s.h * 0.6 + s.f)); ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.3); ctx.fill(); });
      // kayan yıldız
      if (!kayan && t > sonraKayan) kayan = { t, x: Math.random() * W * 0.6 + W * 0.3, y: Math.random() * H * 0.3, dx: -(W * 0.6), dy: H * 0.35 };
      if (kayan) {
        const k = (t - kayan.t) / 0.9;
        if (k > 1) { kayan = null; sonraKayan = t + 4 + Math.random() * 5; }
        else {
          const x = kayan.x + kayan.dx * k, y = kayan.y + kayan.dy * k, g = ctx.createLinearGradient(x, y, x - kayan.dx * 0.18, y - kayan.dy * 0.18);
          g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = Math.sin(k * Math.PI); ctx.strokeStyle = g; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - kayan.dx * 0.18, y - kayan.dy * 0.18); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      // bittiyse kalbin içi dolar ve atar
      if (bittiAn) {
        const k = (now - bittiAn) / 1000, atis = 1 + 0.035 * Math.max(0, Math.sin(k * 5.2)) * Math.min(1, k / 1.5);
        ctx.save(); ctx.translate(W / 2, H * 0.49); ctx.scale(atis, atis); ctx.translate(-W / 2, -H * 0.49);
        kalpYolu();
        const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.49, W * 0.45);
        const a = Math.min(1, Math.max(0, k - 0.3) * 0.8);
        g.addColorStop(0, `rgba(255,170,190,${0.55 * a})`); g.addColorStop(1, `rgba(200,70,110,${0.22 * a})`);
        ctx.fillStyle = g; ctx.fill();
        ctx.restore();
      }
      // çizgiler: önce geniş yumuşak hale, sonra ince parlak çizgi
      const parca = [];
      for (let i = 1; i < sira; i++) parca.push([noktalar[i - 1], noktalar[i], baglanti[i]]);
      if (bittiAn) parca.push([noktalar[n - 1], noktalar[0], bittiAn]);
      for (const [gen, renk] of [[7, "rgba(240,210,154,.16)"], [2, "rgba(255,236,200,.95)"]]) {
        ctx.lineWidth = gen; ctx.strokeStyle = renk; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        parca.forEach(([p, q, an]) => {
          const k = kolay((now - an) / 260), a = ekr(p), b = ekr(q);
          ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
        });
        ctx.stroke();
      }
      // parmak basılıyken son yıldızdan parmağa uzanan ışık ipi
      if (basili && parmak && sira > 0 && !bittiAn) {
        const a = ekr(noktalar[sira - 1]);
        const g = ctx.createLinearGradient(a.x, a.y, parmak.x, parmak.y);
        g.addColorStop(0, "rgba(255,236,200,.85)"); g.addColorStop(1, "rgba(255,236,200,.08)");
        ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(parmak.x, parmak.y); ctx.stroke();
        ctx.globalAlpha = 0.5; ctx.drawImage(sprite, parmak.x - 12, parmak.y - 12, 24, 24); ctx.globalAlpha = 1;
      }
      // bitiş: kalbin çevresinde dönen bir kuyruklu yıldız ve ortadan açılan ışık halkası
      if (bittiAn && now > bittiAn) {
        const k = (now - bittiAn) / 1400;
        if (k < 1.15) {
          const yol = noktalar.map(ekr); yol.push(yol[0]);
          const uzun = [0]; for (let i = 1; i < yol.length; i++) uzun.push(uzun[i - 1] + Math.hypot(yol[i].x - yol[i - 1].x, yol[i].y - yol[i - 1].y));
          const nokta = (u) => {
            const d = Math.max(0, Math.min(1, u)) * uzun[uzun.length - 1]; let i = 1; while (i < uzun.length - 1 && uzun[i] < d) i++;
            const q = (d - uzun[i - 1]) / ((uzun[i] - uzun[i - 1]) || 1); return { x: yol[i - 1].x + (yol[i].x - yol[i - 1].x) * q, y: yol[i - 1].y + (yol[i].y - yol[i - 1].y) * q };
          };
          for (let j = 9; j >= 0; j--) {
            const u = kolay(k) - j * 0.014; if (u < 0 || u > 1) continue;
            const pt = nokta(u), r = (16 - j * 1.3) * (k > 1 ? 1 - (k - 1) / 0.15 : 1);
            if (r <= 0) continue;
            ctx.globalAlpha = 1 - j / 10; ctx.drawImage(sprite, pt.x - r, pt.y - r, r * 2, r * 2);
          }
        }
        const kh = (now - bittiAn - 250) / 1200;
        if (kh > 0 && kh < 1) {
          ctx.globalAlpha = 0.45 * (1 - kh); ctx.strokeStyle = "#f0d29a"; ctx.lineWidth = 1 + 3 * (1 - kh);
          ctx.beginPath(); ctx.arc(W / 2, H * 0.47, kolay(kh) * W * 0.7, 0, 6.3); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // yıldızlar
      const R = yaricap();
      noktalar.forEach((q, i) => {
        const a = ekr(q), hedef = i === sira && !bittiAn, bagli = i < sira || bittiAn;
        let r = bagli ? 15 : 11;
        if (hedef) r = 17 + Math.sin(t * 5) * 3;
        if (bagli && baglanti[i]) r += 10 * Math.max(0, 1 - (now - baglanti[i]) / 350);
        if (bittiAn) r += 3 * Math.max(0, Math.sin((now - bittiAn) / 1000 * 3 - i * 0.45));
        ctx.globalAlpha = bagli || hedef ? 1 : 0.55 + 0.25 * Math.sin(t * 2 + i);
        ctx.drawImage(sprite, a.x - r, a.y - r, r * 2, r * 2);
        if (hedef) {
          const k = (t % 1.4) / 1.4, uyar = Math.max(0, 1 - (t - ipucuAn) / 1.2);
          ctx.globalAlpha = (1 - k) * 0.7 + uyar * 0.3; ctx.strokeStyle = "#f0d29a"; ctx.lineWidth = 1.5 + uyar * 1.5;
          ctx.beginPath(); ctx.arc(a.x, a.y, 8 + k * R * 0.9, 0, 6.3); ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      // kıvılcımlar
      for (let i = kivilcim.length - 1; i >= 0; i--) {
        const s = kivilcim[i], k = (now - s.an) / s.omur;
        if (k >= 1) { kivilcim.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - k;
        const r = s.r * (1 - k * 0.5);
        ctx.drawImage(sprite, s.x + s.vx * k - r, s.y + s.vy * k + 20 * k * k - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(ciz);
    cv._noktalar = () => noktalar.map(ekr); // otomatik test için

    const kivilcimAt = (x, y, adet, guc) => {
      const an = performance.now();
      for (let i = 0; i < adet; i++) { const a = Math.random() * 6.3, h = guc * (0.4 + Math.random() * 0.6); kivilcim.push({ x, y, vx: Math.cos(a) * h, vy: Math.sin(a) * h, r: 3 + Math.random() * 4, an, omur: 500 + Math.random() * 500 }); }
    };
    // Noktanın [a,b] parçasına uzaklığı: hızlı kaydırmada iki olay arasında kalan yıldız da sayılır
    const parcaUzak = (p, a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
      return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
    };
    function dene(e, dokunus) {
      if (bittiAn || !W) return;
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
      const once = !dokunus && parmak ? parmak : { x, y };
      parmak = { x, y };
      let vurdu = false;
      while (sira < n && !bittiAn) {
        const h = ekr(noktalar[sira]);
        if (parcaUzak(h, once, parmak) > yaricap()) break;
        baglanti[sira] = performance.now(); sira++; vurdu = true;
        titre(10 + Math.min(10, sira)); kivilcimAt(h.x, h.y, 6, 26);
        if (sira === 1) bilgi.textContent = Y("yildizDevam");
        if (sira === n) tamamla();
      }
      if (!vurdu && dokunus) { titre(8); ipucuAn = (performance.now() - t0) / 1000; }
    }
    cv.addEventListener("pointerdown", (e) => { e.preventDefault(); basili = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} dene(e, true); });
    cv.addEventListener("pointermove", (e) => { if (basili) dene(e, false); });
    const birak = () => { basili = false; parmak = null; };
    cv.addEventListener("pointerup", birak); cv.addEventListener("pointercancel", birak);

    async function tamamla() {
      bittiAn = performance.now() + 120; basili = false;
      bilgi.classList.add("sonuk");
      await bekle(420); if (!S.canli()) return;
      titre([30, 60, 30, 60, 90]);
      noktalar.forEach((q, i) => setTimeout(() => { if (S.canli()) { const a = ekr(q); kivilcimAt(a.x, a.y, 4, 34); } }, i * 45));
      const r = cv.getBoundingClientRect(); kalp(r.left + r.width / 2, r.top + r.height * 0.45, 30);
      await bekle(900); if (!S.canli()) return;
      // mesaj kelime kelime belirir
      const kelimeler = String(o.mesaj || "").split(/\s+/).filter(Boolean);
      mesaj.innerHTML = kelimeler.map((k, i) => `<span style="--i:${i}">${kac(k)}</span>`).join(" ");
      mesaj.classList.add("gor");
      kutlama(20);
      await bekle(Math.min(4000, 600 + kelimeler.length * 140)); if (!S.canli()) return;
      altKutu.append(kuponButonu(S, bitir));
      altKutu.classList.add("gor");
      requestAnimationFrame(() => altKutu.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }

  // ── (ek) kalpleri yakala ── düşen kalplere dokun; kaçanlar sorun değil, süre yok.
  // Hareket gerçek zamana bağlıdır: yavaş telefonda kare atlasa da kalpler aynı hızda düşer (adil).
  // İlerledikçe kalpler biraz hızlanır ve sıklaşır; kaçırmadan üst üste yakalananlar "seri" olur,
  // ara sıra düşen altın kalp 2 sayılır.
  function kalpler(o, bitir) {
    const S = oturumAc(o.baslik, "kalpler");
    const bilgi = el("p", "panel-alt", kac(o.ipucu)); S.p.append(bilgi);
    const sayac = el("div", "kalp-ilerleme", `<i></i><span></span>`); S.p.append(sayac);
    const cv = el("canvas", "kalp-tuval"); S.p.append(cv);
    const sonuc = el("div", "hafiza-sonuc"); S.p.append(sonuc);
    const hedef = Math.max(3, o.hedef || 15);
    const sayacYazi = sayac.querySelector("span"), sayacCubuk = sayac.querySelector("i");
    let tutulan = 0, seri = 0, enSeri = 0, dogan = 0, W = 0, H = 0, bitti = false, bittiAn = 0, son = performance.now(), dogum = 0.3;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const ctx = cv.getContext("2d");
    const yazitipi = getComputedStyle(sayac).fontFamily || "Georgia, serif";
    const guncelle = () => {
      sayacYazi.textContent = sablon(o.sayac, { n: Math.min(tutulan, hedef), hedef });
      sayacCubuk.style.transform = `scaleX(${Math.min(1, tutulan / hedef)})`;
    };
    guncelle();
    function boyut() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    boyut();
    const ro = window.ResizeObserver ? new ResizeObserver(boyut) : null;
    ro ? ro.observe(cv) : addEventListener("resize", boyut);
    // kalp çizimleri bir kez hazırlanır (her karede yol çizmekten çok ucuz)
    const kalpResmi = (renk1, renk2, parilti) => {
      const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
      if (parilti) {
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, "rgba(255,236,180,.75)"); r.addColorStop(0.5, "rgba(255,214,140,.25)"); r.addColorStop(1, "rgba(255,214,140,0)");
        g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      }
      g.translate(64, 69); g.scale(parilti ? 2.7 : 3.5, parilti ? 2.7 : 3.5);
      g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-16, 1, -14, -13, -6, -13); g.bezierCurveTo(-2, -13, 0, -10, 0, -8);
      g.bezierCurveTo(0, -10, 2, -13, 6, -13); g.bezierCurveTo(14, -13, 16, 1, 0, 12); g.closePath();
      const gr = g.createLinearGradient(0, -13, 0, 12); gr.addColorStop(0, renk1); gr.addColorStop(1, renk2);
      g.fillStyle = gr; g.fill();
      g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-6, -7, 3, 1.8, -0.6, 0, 6.3); g.fill();
      return c;
    };
    const resimler = [kalpResmi("#ffb3c4", "#d94f74"), kalpResmi("#ffd0da", "#e8788f"), kalpResmi("#ffc2d4", "#c2456b")];
    const altinResim = kalpResmi("#fff3c8", "#e0a23c", true);
    const dusen = [], patlama = [], kivilcim = [], dalga = [];

    function yeni() {
      const p = Math.min(1, tutulan / hedef);
      const altin = dogan >= 5 && tutulan < hedef - 2 && Math.random() < 0.12;
      dogan++;
      const b = Math.max(42, Math.min(W, H) * (0.135 + Math.random() * 0.04));
      // Bir öncekinin hemen yanına düşmesin: birkaç denemede boş bir sütun ara
      let x = W / 2;
      for (let d = 0; d < 5; d++) { x = b / 2 + Math.random() * (W - b); if (!dusen.some((k) => k.y < b * 1.6 && Math.abs(k.x - x) < b * 1.1)) break; }
      dusen.push({
        x, y: -b / 2, b, altin, f: Math.random() * 6, s: 0.6 + Math.random() * 0.8,
        v: H * (0.15 + Math.random() * 0.07 + p * 0.1) * (altin ? 1.2 : 1),
        r: altin ? altinResim : resimler[(Math.random() * resimler.length) | 0],
      });
    }
    function patlat(k, x, y, deger) {
      const an = performance.now();
      patlama.push({ x, y, b: k.b, r: k.r, an, deger, seri, altin: k.altin });
      const adet = k.altin ? 12 : 7;
      for (let i = 0; i < adet; i++) {
        const a = (i / adet) * 6.28 + Math.random() * 0.5, h = k.b * (1.1 + Math.random() * 0.9);
        kivilcim.push({ x, y, vx: Math.cos(a) * h, vy: Math.sin(a) * h - k.b * 0.6, an, omur: 550 + Math.random() * 350, b: k.b * (0.18 + Math.random() * 0.14), r: k.altin && i % 2 ? altinResim : k.r });
      }
    }

    function ciz(now) {
      if (!S.canli() || !cv.isConnected) { ro && ro.disconnect(); return; }
      requestAnimationFrame(ciz);
      let dt = (now - son) / 1000; son = now;
      if (dt > 0.25 || dt < 0) dt = 0;          // sekme arkadaydı: kalpler olduğu yerde beklesin
      dt = Math.min(dt, 0.1);
      if (!W) return boyut();
      if (!bitti) {
        const ekranda = dusen.reduce((n, k) => n + (k.y > 0 ? 1 : 0), 0);
        if (!ekranda) dogum = Math.min(dogum, 0.18);  // ekran hiç boş kalmasın
        if ((dogum -= dt) <= 0 && dusen.length < 7) { yeni(); const p = Math.min(1, tutulan / hedef); dogum = 0.8 - p * 0.3 + Math.random() * 0.45; }
      }
      ctx.clearRect(0, 0, W, H);
      for (let i = dusen.length - 1; i >= 0; i--) {
        const k = dusen[i];
        k.y += (bitti ? -k.v * 2.4 : k.v) * dt; k.f += dt * k.s * 2;
        const x = Math.max(k.b / 2, Math.min(W - k.b / 2, k.x + Math.sin(k.f) * k.b * 0.35));
        if (k.y > H + k.b / 2) { dusen.splice(i, 1); seri = 0; continue; }   // kaçtı: seri biter (ceza yok)
        if (k.y < -k.b * 2) { dusen.splice(i, 1); continue; }
        const alt = Math.max(0, Math.min(1, (H + k.b * 0.3 - k.y) / (H * 0.15)));
        ctx.globalAlpha = bitti ? 0.85 : alt;
        const sk = k.altin ? 1 + 0.08 * Math.sin(now / 130) : 1, bb = k.b * sk * (k.altin ? 1.45 : 1);
        ctx.save(); ctx.translate(x, k.y); ctx.rotate(Math.sin(k.f * 0.8) * 0.25);
        ctx.drawImage(k.r, -bb / 2, -bb / 2, bb, bb); ctx.restore();
        k.cx = x;
      }
      // dokunulan ama boşa giden yer: küçük bir halka (dokunuş algılandı)
      for (let i = dalga.length - 1; i >= 0; i--) {
        const d = dalga[i], k = (now - d.an) / 320;
        if (k >= 1) { dalga.splice(i, 1); continue; }
        ctx.globalAlpha = 0.45 * (1 - k); ctx.strokeStyle = "#ffd6df"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(d.x, d.y, 6 + k * 18, 0, 6.3); ctx.stroke();
      }
      // yakalanan kalp büyüyüp söner, halkası açılır
      ctx.textAlign = "center";
      for (let i = patlama.length - 1; i >= 0; i--) {
        const p = patlama[i], k = (now - p.an) / 750;
        if (k >= 1) { patlama.splice(i, 1); continue; }
        if (k < 0.35) {
          const q = k / 0.35, bb = p.b * (1 + q * 0.7) * (p.altin ? 1.45 : 1);
          ctx.globalAlpha = 1 - q; ctx.drawImage(p.r, p.x - bb / 2, p.y - bb / 2, bb, bb);
        }
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = p.altin ? "#f0d29a" : "#ffd6df"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.b * (0.3 + kolay(k) * 0.9), 0, 6.3); ctx.stroke();
        const yuk = kolay(Math.min(1, k * 1.6)) * 30, boy = Math.round(p.b * (p.altin ? 0.5 : 0.4));
        ctx.fillStyle = "#f0d29a"; ctx.font = `italic ${boy}px ${yazitipi}`;
        ctx.fillText("+" + p.deger, p.x, p.y - p.b * 0.45 - yuk);
        if (p.seri >= 3) {
          const buyuk = p.seri % 5 === 0;
          ctx.fillStyle = buyuk ? "#fff1c8" : "#ffc1cc"; ctx.font = `italic ${Math.round(boy * (buyuk ? 0.85 : 0.65))}px ${yazitipi}`;
          ctx.fillText(sablon(Y("kalplerSeri", { n: p.seri }) || "×{n}", { n: p.seri }), p.x, p.y - p.b * 0.45 - yuk - boy * 0.95);
        }
      }
      for (let i = kivilcim.length - 1; i >= 0; i--) {
        const s = kivilcim[i], k = (now - s.an) / s.omur;
        if (k >= 1) { kivilcim.splice(i, 1); continue; }
        const e = 1 - Math.pow(1 - k, 2);
        ctx.globalAlpha = 1 - k * k;
        const bb = s.b * (1 - k * 0.4);
        ctx.drawImage(s.r, s.x + s.vx * e - bb / 2, s.y + s.vy * e + H * 0.25 * k * k - bb / 2, bb, bb);
      }
      // bitiş: ortadan yumuşak bir ışık dalgası
      if (bittiAn) {
        const k = (now - bittiAn) / 1100;
        if (k < 1) {
          ctx.globalAlpha = 0.5 * (1 - k); ctx.strokeStyle = "#f0d29a"; ctx.lineWidth = 3 * (1 - k) + 1;
          ctx.beginPath(); ctx.arc(W / 2, H / 2, kolay(k) * Math.hypot(W, H) * 0.55, 0, 6.3); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    const kolay = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
    requestAnimationFrame(ciz);
    cv._kalpler = () => dusen.map((k) => ({ x: k.cx ?? k.x, y: k.y, altin: k.altin, bx: k.x, v: k.v })); // otomatik test için
    cv.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (bitti || !W) return;
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
      // En yakın kalp; dokunuşun gecikmesi için kalbin düştüğü yönde biraz tolerans
      let en = -1, ed = Infinity;
      dusen.forEach((k, i) => {
        let dy = k.y - y; if (dy > 0) dy = Math.max(0, dy - k.v * 0.2);
        const d = Math.hypot((k.cx ?? k.x) - x, dy) / Math.max(38, k.b * (k.altin ? 1 : 0.9));
        if (d < ed) { ed = d; en = i; }
      });
      if (en < 0 || ed > 1) { dalga.push({ x, y, an: performance.now() }); return; }
      const k = dusen.splice(en, 1)[0], deger = k.altin ? 2 : 1;
      tutulan += deger; seri++; enSeri = Math.max(enSeri, seri);
      patlat(k, k.cx ?? k.x, k.y, deger);
      guncelle();
      if (seri >= 5 && seri % 5 === 0) { titre([18, 30, 18, 30, 40]); kalp(e.clientX, e.clientY, 10); }
      else if (k.altin) { titre([15, 25, 30]); kalp(e.clientX, e.clientY, 8); }
      else { titre(12); kalp(e.clientX, e.clientY, 4); }
      sayac.classList.remove("pit", "altin-pit"); void sayac.offsetWidth; sayac.classList.add(k.altin ? "altin-pit" : "pit");
      if (tutulan >= hedef) tamam();
    });
    async function tamam() {
      bitti = true; bittiAn = performance.now(); titre([30, 50, 30, 50, 90]); kutlama(22);
      sayac.classList.add("dolu");
      const r = cv.getBoundingClientRect(); kalp(r.left + r.width / 2, r.top + r.height / 2, 24);
      const eski = rekorOku("kalpler-seri"), yeniRekor = enSeri > eski && eski > 0;
      if (enSeri > eski) rekorYaz("kalpler-seri", enSeri);
      await bekle(700); if (!S.canli()) return;
      // Boş kalan oyun alanı söner ve yer kaplamaz: sonuç yazısı + kupon düğmesi ortada kalır.
      cv.classList.add("sonuyor");
      await bekle(azHareket ? 0 : 420); if (!S.canli()) return;
      bilgi.remove(); cv.remove();
      S.p.classList.add("kalpler-bitti");
      sonuc.append(el("p", "tepki gor", kac(o.bitti)));
      if (enSeri >= 3 && Y("kalplerEnSeri")) {
        const s = el("p", "oyun-istatistik", kac(Y("kalplerEnSeri", { n: enSeri })));
        if (yeniRekor) s.append(el("span", "rekor", kac(Y("yeniRekor"))));
        sonuc.append(s);
      }
      sonuc.append(kuponButonu(S, bitir));
      sonuc.classList.add("gor");
      requestAnimationFrame(() => sonuc.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }

  // ── defter şifreleri ──
  // Defterde saklı kelimeler. Büyük/küçük harf, Türkçe harfler (ş/s, ç/c, ğ/g, ü/u, ö/o, ı/i) ve boşluklar önemsizdir.
  const SIRLAR = (Array.isArray(C.sifreler) ? C.sifreler : []).filter((x) => x && String(x.kod || "").trim());
  const TR = { ş: "s", ç: "c", ğ: "g", ü: "u", ö: "o", ı: "i", â: "a", î: "i", û: "u" };
  const sirNorm = (s) => String(s ?? "").replace(/İ/g, "i").replace(/I/g, "ı").toLocaleLowerCase("tr")
    .replace(/[şçğüöıâîû]/g, (c) => TR[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  const sirAnahtar = (x) => sirNorm(x.kod);
  const sirTarihi = (x) => (x.tarih ? new Date(x.tarih).getTime() : 0);
  const acikSirlar = () => { const a = oku(SIR); return SIRLAR.filter((x) => a.includes(sirAnahtar(x))); };
  const gunYaz = (t) => { try { return new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" }); } catch (e) { return ""; } };
  const sarkiAdi = (n) => { const s = (C.sarkilar || [])[(n | 0) - 1]; return s ? s.ad : ""; };
  const sarkiCal = (n) => { try { typeof window.sarkiCal === "function" && window.sarkiCal(n | 0); } catch (e) {} };

  // Sırrın içeriği: isteğe bağlı polaroid, başlık, yazı, şarkı
  function sirOdulu(x, yeni) {
    const d = el("div", "sir-odul" + (yeni ? " yeni" : ""));
    if (x.foto) {
      const f = el("figure", "sir-polaroid");
      f.innerHTML = `<img alt="" draggable="false">` + (x.baslik ? `<figcaption>${kac(x.baslik)}</figcaption>` : "");
      resimKoy(f.querySelector("img"), x.foto);
      d.append(f);
    } else if (x.baslik) d.append(el("h3", "sir-baslik", kac(x.baslik)));
    if (x.yazi) {
      const p = el("div", "sir-yazi");
      String(x.yazi).split(/\n+/).forEach((satir, i) => { const s = el("p", "", kac(satir)); s.style.setProperty("--i", i); p.append(s); });
      d.append(p);
    }
    if (x.sarki && typeof window.sarkiCal === "function") {
      const b = el("button", "ince-btn altin sir-sarki", kac(Y("sirSarki", { ad: sarkiAdi(x.sarki) })));
      b.onclick = () => { titre(8); sarkiCal(x.sarki); };
      d.append(b);
    }
    return d;
  }

  function sirlarPaneli(geri) {
    const S = oturumAc(Y("sirBaslik"), "sir");
    S.p.append(el("p", "panel-alt", kac(Y("sirAlt"))));
    const kilit = el("div", "sir-kilit", `<span class="sir-isik"></span><span class="sir-delik"></span>`);
    S.p.append(kilit);
    const form = el("form", "sir-form");
    form.setAttribute("autocomplete", "off");
    const girdi = el("input", "sir-girdi");
    Object.assign(girdi, { type: "text", lang: "tr", maxLength: 40, spellcheck: false, placeholder: Y("sirYerTutucu") });
    girdi.setAttribute("autocapitalize", "characters"); girdi.setAttribute("autocorrect", "off"); girdi.setAttribute("enterkeyhint", "go");
    girdi.setAttribute("aria-label", Y("sirBaslik"));
    const ac = el("button", "ince-btn altin sir-ac", kac(Y("sirAc"))); ac.type = "submit";
    form.append(girdi, ac); S.p.append(form);
    const tepki = el("p", "tepki sir-tepki"); S.p.append(tepki);
    const odulKutu = el("div", "sir-odul-kutu"); S.p.append(odulKutu);
    const liste = el("div", "sir-liste"); S.p.append(liste);
    if (typeof geri === "function") { const g = el("button", "ince-btn sir-geri", kac(Y("geri"))); g.onclick = geri; S.p.append(g); }

    const listeCiz = (vurgu) => {
      liste.innerHTML = "";
      const a = acikSirlar(); if (!a.length) return;
      liste.append(el("p", "sir-liste-baslik", kac(Y("sirlarListe"))));
      a.forEach((x, i) => {
        const b = el("button", "sir-satir" + (x === vurgu ? " vurgu" : ""), `<span>🗝️</span><b>${kac(x.baslik || Y("sirNo", { no: i + 1 }))}</b>`);
        b.onclick = () => { titre(8); goster(x, false); };
        liste.append(b);
      });
    };
    let sonYanlis = -1, mesgul = false;
    const soyle = (yazi, sallan) => {
      tepki.textContent = yazi; tepki.className = "tepki sir-tepki gor";
      if (sallan) { form.classList.remove("sallan"); void form.offsetWidth; form.classList.add("sallan"); }
    };
    function goster(x, yeni) {
      odulKutu.innerHTML = "";
      const o = sirOdulu(x, yeni); odulKutu.append(o);
      if (!yeni) tepki.className = "tepki sir-tepki";
      requestAnimationFrame(() => o.scrollIntoView({ behavior: azHareket ? "auto" : "smooth", block: "nearest" }));
    }
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (mesgul || !S.canli()) return;
      const n = sirNorm(girdi.value);
      if (!n) { soyle(Y("sirBos"), true); titre(10); return; }
      const x = SIRLAR.find((s) => sirAnahtar(s) === n);
      if (!x) {
        const y = (C.yazilar || {}).sirYanlis, ys = Array.isArray(y) ? y : [y || ""];
        let k; do { k = (Math.random() * ys.length) | 0; } while (ys.length > 1 && k === sonYanlis);
        sonYanlis = k; soyle(ys[k], true); titre([15, 30, 15]);
        return;
      }
      if (sirTarihi(x) > simdiFn()) { soyle(Y("sirErken", { gun: gunYaz(x.tarih) }), true); titre(10); return; }
      const acilmis = oku(SIR);
      const ilk = !acilmis.includes(n);
      if (ilk) { acilmis.push(n); yaz(SIR, acilmis); window.OYUN.yenile && window.OYUN.yenile(); }
      mesgul = true; girdi.blur();
      odulKutu.innerHTML = "";
      kilit.classList.remove("acil"); void kilit.offsetWidth; kilit.classList.add("acil");
      form.classList.add("dogru");
      titre([30, 50, 30, 50, 80]);
      await bekle(azHareket ? 0 : 650); if (!S.canli()) return;
      const [kx, ky] = merkez(kilit); kalp(kx, ky, 20); kutlama(18);
      soyle(Y(ilk ? "sirAcildi" : "sirTekrar"), false);
      if (ilk && x.sarki) sarkiCal(x.sarki);
      await bekle(azHareket ? 0 : 450); if (!S.canli()) return;
      goster(x, true); listeCiz(x);
      girdi.value = ""; girdi.classList.remove("uzun"); form.classList.remove("dogru"); mesgul = false;
    };
    girdi.oninput = () => {
      girdi.classList.toggle("uzun", girdi.value.length > 9);
      if (tepki.classList.contains("gor") && !mesgul) tepki.className = "tepki sir-tepki";
    };
    listeCiz();
    if (matchMedia("(hover:hover) and (pointer:fine)").matches) setTimeout(() => S.canli() && girdi.focus(), 350);
  }

  // ── tüm oyunlar (3 Ocak'tan sonra tekrar ziyaret için) ──
  function oyunlarPaneli() {
    const S = oturumAc(Y("oyunlarBaslik"), "liste");
    const bitti = oku(BITTI), simdi = simdiFn();
    const liste = el("div", "oyun-liste"); S.p.append(liste);
    const satir = (ikon, ad, alt, cls, tik) => {
      const b = el("button", "oyun-satir " + (cls || ""), `<span class="os-ikon">${ikon}</span><span class="os-ad"><b>${kac(ad)}</b>${alt ? `<small>${kac(alt)}</small>` : ""}</span>`);
      b.style.setProperty("--i", liste.children.length);
      b.onclick = tik; liste.append(b); return b;
    };
    LISTE.forEach((g) => {
      const acik = new Date(g.o.tarih).getTime() <= simdi, tamam = bitti.includes(g.id);
      const b = satir(kac(acik ? g.ikon : "🔒"), g.o.baslik || g.gun, g.gun, (acik ? "" : "kilit ") + (tamam ? "tamam" : ""), () => {
        if (!acik) { const [x, y] = merkez(b); kalp(x, y, 4); titre(10); window.notGoster && window.notGoster(Y("kilitliOyun", { gun: g.gun })); return; }
        titre(8); g.oyna(g.o, bitirici(g.id));
      });
      if (tamam) b.append(el("span", "os-tik", "✓"));
    });
    const ek = el("div", "oyun-liste ek"); S.p.append(ek);
    const ekSatir = (ikon, ad, tik) => { const b = el("button", "oyun-satir", `<span class="os-ikon">${ikon}</span><span class="os-ad"><b>${kac(ad)}</b></span><span class="os-ok">›</span>`); b.style.setProperty("--i", LISTE.length + ek.children.length); b.onclick = () => { titre(8); tik(); }; ek.append(b); };
    ekSatir("🎟️", Y("oyunlarKuponlar", { n: oku(KUPON).length }), () => kuponlariGoster(oyunlarPaneli));
    if (SIRLAR.length) ekSatir("🗝️", Y("oyunlarSirlar", { n: acikSirlar().length }), () => sirlarPaneli(oyunlarPaneli));
    return S.p;
  }

  window.resimKucuk = resimKucuk;
  window.OYUN = {
    gunleriCiz, kuponlariGoster: (geri) => kuponlariGoster(typeof geri === "function" ? geri : null), panelAc, panelKapat, kuponSayisi: () => oku(KUPON).length,
    oyunlarPaneli, sirlarPaneli: (geri) => sirlarPaneli(geri), sirVar: () => SIRLAR.length > 0, sirSayisi: () => acikSirlar().length,
  };
})();
