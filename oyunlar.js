// Günlük oyunlar ve aşk kuponları
(function () {
  const C = window.ICERIK, O = C.oyunlar || {};
  const Y = (k, d = {}) => String((C.yazilar || {})[k] ?? "").replace(/\{(\w+)\}/g, (_, a) => d[a] ?? "");
  const etiket = (id, varsayilan) => ((C.yazilar || {}).gunEtiketleri || {})[id] || varsayilan;
  const $ = (id) => document.getElementById(id);
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  // Önizlemede (?tarih=...) kazanılanlar ayrı saklanır, gerçek ziyareti etkilemez. ?sifirla=1 hepsini siler.
  const URLP = new URLSearchParams(location.search);
  if (URLP.has("sifirla")) Object.keys(localStorage).filter((k) => k.includes("3ocak-")).forEach((k) => localStorage.removeItem(k));
  const ON = URLP.has("tarih") ? "onizleme-" : "";
  const KUPON = ON + "3ocak-kupon", BITTI = ON + "3ocak-oyun";
  const oku = (k) => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } };
  const yaz = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const kalp = (x, y, n) => window.kalpEkran && window.kalpEkran(x, y, n);
  const titre = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const kac = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const LISTE = [
    { id: "yarisma", gun: etiket("yarisma", "1 Ocak"), ikon: "💭", oyna: yarisma },
    { id: "hafiza", gun: etiket("hafiza", "2 Ocak"), ikon: "🃏", oyna: hafiza },
    { id: "yildiz", gun: etiket("yildiz", "3 Ocak"), ikon: "✨", oyna: yildiz },
  ].filter((o) => O[o.id]);

  // ── panel ──
  const panel = $("oyunPanel"), ic = $("oyunIcerik");
  function panelAc(baslik) {
    ic.innerHTML = "";
    if (baslik) ic.append(el("h2", "panel-baslik", kac(baslik)));
    panel.classList.remove("gizli");
    return ic;
  }
  function panelKapat() { panel.classList.add("gizli"); window.OYUN.kapaninca && window.OYUN.kapaninca(); }
  $("oyunKapat").onclick = panelKapat;
  panel.addEventListener("click", (e) => { if (e.target === panel) panelKapat(); });

  // ── günler ──
  let simdiFn = () => Date.now();
  function gunleriCiz(simdi, kutu) {
    simdiFn = simdi;
    const ciz = () => {
      kutu.innerHTML = "";
      const bitti = oku(BITTI);
      LISTE.forEach((o) => {
        const acik = new Date(O[o.id].tarih).getTime() <= simdi();
        const b = el("button", "gun" + (acik ? "" : " kilit") + (bitti.includes(o.id) ? " tamam" : ""));
        b.innerHTML = `<span class="gun-ikon">${acik ? (bitti.includes(o.id) ? "✓" : o.ikon) : "🔒"}</span><span class="gun-ad">${kac(o.gun)}</span>`;
        b.onclick = () => {
          if (!acik) { kalp(b.getBoundingClientRect().x + 30, b.getBoundingClientRect().y, 4); window.notGoster && window.notGoster(Y("kilitliOyun", { gun: o.gun })); return; }
          o.oyna(O[o.id], () => kazan(o.id, O[o.id].kupon));
        };
        kutu.append(b);
      });
      if (oku(KUPON).length) { const k = el("button", "gun kupon-btn", `<span class="gun-ikon">🎟️</span><span class="gun-ad">${kac(Y("kuponlarButonu"))}</span>`); k.onclick = kuponlariGoster; kutu.append(k); }
    };
    ciz();
    window.OYUN.yenile = ciz;
    setInterval(ciz, 30000);
  }

  // ── kupon ──
  async function kazan(id, kupon) {
    const b = oku(BITTI); if (!b.includes(id)) { b.push(id); yaz(BITTI, b); }
    const k = oku(KUPON); if (kupon && !k.find((x) => x.id === id)) { k.push({ id, ...kupon }); yaz(KUPON, k); }
    titre([30, 50, 30, 50, 90]);
    for (let i = 0; i < 6; i++) setTimeout(() => kalp(Math.random() * innerWidth, innerHeight * (0.3 + Math.random() * 0.4), 10), i * 160);
    await bekle(700);
    if (kupon) {
      const p = panelAc();
      p.append(el("p", "kazandin", kac(Y("kuponKazandin"))));
      p.append(kuponKart(kupon, true));
      p.append(el("p", "panel-alt", kac(Y("kuponKaydedildi"))));
      const t = el("button", "ince-btn altin", kac(Y("kuponTamam"))); t.onclick = panelKapat; p.append(t);
    }
    window.OYUN.yenile && window.OYUN.yenile();
  }
  function kuponKart(k, yeni) {
    const d = el("div", "kupon" + (yeni ? " yeni" : ""));
    d.innerHTML = `<div class="kupon-ikon">${kac(k.ikon || "♥")}</div><div class="kupon-yazi"><b>${kac(k.baslik)}</b><span>${kac(k.alt || "")}</span></div><div class="kupon-damga">${kac(Y("kuponDamga"))}</div>`;
    return d;
  }
  function kuponlariGoster() {
    const p = panelAc(Y("kuponlarBaslik"));
    const k = oku(KUPON);
    if (!k.length) p.append(el("p", "panel-alt", kac(Y("kuponYok"))));
    k.forEach((x) => p.append(kuponKart(x)));
    p.append(el("p", "panel-alt", kac(Y("kuponKullan"))));
  }

  // ── 1) bilgi yarışması ──
  async function yarisma(o, bitir) {
    const p = panelAc(o.baslik);
    const govde = el("div", "yarisma"); p.append(govde);
    for (let i = 0; i < o.sorular.length; i++) {
      const s = o.sorular[i];
      govde.innerHTML = "";
      const ilerleme = el("div", "ilerleme"); o.sorular.forEach((_, j) => ilerleme.append(el("span", j < i ? "dolu" : j === i ? "simdi" : "")));
      govde.append(ilerleme);
      govde.append(el("p", "soru", kac(s.soru)));
      const sec = el("div", "secenekler"); govde.append(sec);
      const tepki = el("p", "tepki"); govde.append(tepki);
      await new Promise((devam) => {
        s.secenekler.forEach((t, j) => {
          const b = el("button", "secenek", kac(t));
          b.onclick = async (e) => {
            if (j === s.dogru) {
              b.classList.add("dogru"); kalp(e.clientX, e.clientY, 14); titre(25);
              sec.querySelectorAll("button").forEach((x) => (x.disabled = true));
              tepki.textContent = s.not || Y("yarismaDogruVarsayilan"); tepki.className = "tepki gor";
              await bekle(2400); devam();
            } else {
              b.classList.add("yanlis"); b.disabled = true; titre([15, 30, 15]);
              tepki.textContent = o.yanlis[(Math.random() * o.yanlis.length) | 0]; tepki.className = "tepki gor sallan";
              setTimeout(() => tepki.classList.remove("sallan"), 500);
            }
          };
          sec.append(b);
        });
      });
    }
    bitir();
  }

  // ── 2) hafıza ──
  function hafiza(o, bitir) {
    const p = panelAc(o.baslik);
    const bilgi = el("p", "panel-alt", kac(Y("hafizaBaslangic"))); p.append(bilgi);
    const izgara = el("div", "hafiza"); p.append(izgara);
    const kartlar = [...o.fotolar, ...o.fotolar].map((f, i) => ({ f, i })).sort(() => Math.random() - 0.5);
    let acik = [], bulunan = 0, hamle = 0, kilit = false;
    kartlar.forEach((k) => {
      const d = el("button", "hkart");
      d.innerHTML = `<div class="hkart-ic"><div class="hkart-arka">♥</div><div class="hkart-on"><img alt="" src="${kac(k.f)}"></div></div>`;
      d.onclick = async (e) => {
        if (kilit || d.classList.contains("acik")) return;
        d.classList.add("acik"); acik.push({ d, k }); titre(8);
        if (acik.length < 2) return;
        hamle++; bilgi.textContent = Y("hafizaHamle", { hamle });
        const [a, b] = acik; acik = [];
        if (a.k.f === b.k.f) {
          a.d.classList.add("bulundu"); b.d.classList.add("bulundu"); kalp(e.clientX, e.clientY, 12); titre(25);
          if (++bulunan === o.fotolar.length) { bilgi.textContent = Y("hafizaBitti", { hamle }); await bekle(1600); bitir(); }
        } else { kilit = true; await bekle(850); a.d.classList.remove("acik"); b.d.classList.remove("acik"); kilit = false; }
      };
      izgara.append(d);
    });
  }

  // ── 3) yıldızları birleştir ──
  function yildiz(o, bitir) {
    const p = panelAc(o.baslik);
    const bilgi = el("p", "panel-alt", kac(Y("yildizBaslangic"))); p.append(bilgi);
    const cv = el("canvas", "yildiz-tuval"); p.append(cv);
    const mesaj = el("p", "yildiz-mesaj"); p.append(mesaj);
    const n = 14, noktalar = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2 + Math.PI;
      noktalar.push({ x: (16 * Math.pow(Math.sin(t), 3)) / 17, y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 });
    }
    noktalar.forEach((q) => { q.x += (Math.random() - 0.5) * 0.07; q.y += (Math.random() - 0.5) * 0.07; });
    let sira = 0, bitti = false, t0 = performance.now(), W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
    const ctx = cv.getContext("2d");
    const ekr = (q) => ({ x: W / 2 + q.x * W * 0.4, y: H * 0.47 + q.y * H * 0.4 });
    function boyut() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    boyut();
    const arka = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, f: Math.random() * 6 }));
    function ciz(now) {
      if (panel.classList.contains("gizli") || !cv.isConnected) return;
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      arka.forEach((s) => { ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(t + s.f)); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(240,210,154,.9)"; ctx.lineWidth = 2; ctx.shadowColor = "#f0d29a"; ctx.shadowBlur = 12;
      ctx.beginPath();
      for (let i = 0; i < Math.min(sira, n); i++) { const a = ekr(noktalar[i]); i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y); }
      if (bitti) ctx.closePath();
      ctx.stroke();
      if (bitti) { ctx.fillStyle = `rgba(232,120,150,${Math.min(0.35, (t - bitti) * 0.2)})`; ctx.fill(); }
      ctx.shadowBlur = 0;
      noktalar.forEach((q, i) => {
        const a = ekr(q), hedef = i === sira % n && !bitti;
        const r = hedef ? 7 + Math.sin(t * 5) * 2.5 : i < sira ? 5 : 3.5;
        const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r * 3.2);
        g.addColorStop(0, i < sira || hedef ? "rgba(255,240,210,1)" : "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,220,180,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, r * 3.2, 0, 7); ctx.fill();
      });
      requestAnimationFrame(ciz);
    }
    requestAnimationFrame(ciz);
    cv.addEventListener("pointerdown", async (e) => {
      if (bitti) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hedef = ekr(noktalar[sira % n]);
      if (Math.hypot(hedef.x - x, hedef.y - y) > 34) { titre(10); return; }
      sira++; titre(12); kalp(e.clientX, e.clientY, 5);
      if (sira === n) {
        sira = n + 1; bitti = (performance.now() - t0) / 1000;
        bilgi.textContent = "";
        mesaj.textContent = o.mesaj; mesaj.classList.add("gor");
        kalp(r.left + W / 2, r.top + H / 2, 30);
        await bekle(4200); bitir();
      }
    });
  }

  window.OYUN = { gunleriCiz, kuponlariGoster, panelAc, kuponSayisi: () => oku(KUPON).length };
})();
