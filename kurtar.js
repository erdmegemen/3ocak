// Kurtarma: uygulama.js (ES modülü + three.js) hiç yüklenemezse ya da daha giriş kapısı hazır olmadan
// çökerse (çok eski telefon, bozuk tarayıcı, beklenmedik hata) ekran boş/takılı kalmasın diye
// sade bir yedek akış: geri sayım → (3 Ocak 20.00'den sonra) giriş cümleleri → fotoğraflar → mektup → final.
// Bütün yazılar icerik.js'ten gelir. Eski tarayıcılarda da çalışsın diye bilerek eski (ES5) yazıldı.
(function () {
  var C = window.ICERIK || {}, Yz = C.yazilar || {};
  var $ = function (id) { return document.getElementById(id); };
  var bitti = false;

  function modulHatasi(e) {
    // Kapı hazır olduktan sonraki hatalar uygulamanın kendi işi (orada kendi yedekleri var)
    if (window.__uygHazir || bitti) return;
    var dosya = (e && e.filename) || "";
    // sadece uygulama/three içinden gelen hatalar (başka betiklerin — ör. tarayıcı eklentisi — hataları sayılmaz;
    // modül hiç başlamazsa aşağıdaki süre dolunca zaten devreye girilir)
    if (/uygulama|three/.test(dosya)) setTimeout(kurtar, 300);
  }
  window.addEventListener("error", modulHatasi);
  window.addEventListener("unhandledrejection", function (e) {
    var st = String((e && e.reason && (e.reason.stack || e.reason.message)) || "");
    if (window.__uyg && !window.__uygHazir && /uygulama|three/.test(st)) setTimeout(kurtar, 300);
  });
  // Modül (three.js dahil) yüklenip çalıştıktan sonra DOMContentLoaded gelir: o an hâlâ başlamamışsa yüklenemedi demektir.
  // Yavaş ağda (yılbaşı gecesi mobil) süreyle erken pes etmesin: sadece uzun bir yedek süre.
  document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { if (!window.__uyg) kurtar(); }, 500); });
  setTimeout(function () { if (!window.__uyg) kurtar(); }, 30000);
  setTimeout(function () { if (!window.__uygHazir) kurtar(); }, 40000);

  function sinifAc(el, ad, acik) {
    if (!el) return;
    var s = " " + el.className + " ", a = " " + ad + " ";
    if (acik && s.indexOf(a) < 0) el.className = (el.className + " " + ad).replace(/^\s+/, "");
    if (!acik) el.className = s.replace(a, " ").replace(/^\s+|\s+$/g, "");
  }
  function katman(id, acik) { sinifAc($(id), "gizli", !acik); }
  function yazi(el, t) { if (el) el.textContent = t == null ? "" : String(t); }
  function tarih(s, varsayilan) {
    var t = new Date(s).getTime();
    return isNaN(t) ? varsayilan : t;
  }

  var q = location.search, m = /[?&]tarih=([^&]+)/.exec(q), tp = m ? decodeURIComponent(m[1]) : "";
  var fark = tp ? tarih(tp + (tp.length <= 10 ? "T21:00:00+03:00" : ""), Date.now()) - Date.now() : 0;
  var simdi = function () { return Date.now() + fark; };
  var acilis = tarih(C.acilis, 0);

  function kurtar() {
    if (bitti || window.__uygHazir) return;
    bitti = true; window.__kurtarildi = true;
    var kok = document.documentElement;
    if (kok.className.indexOf("duz") < 0) kok.className += " duz";
    var yk = $("yukleniyor");
    if (!yk) return;
    var tekrar = false;
    try { tekrar = simdi() >= acilis && !!Yz.kapiYaziTekrar && !!localStorage.getItem((tp ? "onizleme-" : "") + "3ocak-final-goruldu"); } catch (e) {}
    yazi($("kapiYazi"), tekrar ? Yz.kapiYaziTekrar : Yz.kapiYazi); yazi($("kapiAlt"), tekrar ? Yz.kapiAltTekrar : Yz.kapiAlt);
    sinifAc(yk, "hazir", true);
    var basti = false;
    yk.addEventListener("click", function () {
      if (basti) return; basti = true;
      sinifAc(yk, "gizli", true);
      muzik();
      if (simdi() < acilis) geriSayim(); else giris();
    });
  }

  function muzik() {
    try {
      var L = C.sarkilar || [], i = Math.max(0, (simdi() < acilis ? 1 : (C.acilisSarkisi || 1)) - 1), s = L[i] || L[0], a = $("muzik");
      if (!s || !s.dosya || !a || C.bekleyisteMuzik === false && simdi() < acilis) return;
      a.src = s.dosya; a.loop = true; a.volume = 0.7;
      var p = a.play(); if (p && p["catch"]) p["catch"](function () {});
    } catch (e) {}
  }

  function geriSayim() {
    var b = C.bekleme || {};
    yazi($("bekleBaslik"), b.baslik); yazi($("bekleAlt"), b.alt); yazi($("dokunYazi"), "");
    var birim = Yz.sayacBirimleri || [], sp = document.querySelectorAll(".sayac span");
    for (var i = 0; i < sp.length && i < birim.length; i++) yazi(sp[i], birim[i]);
    try { if (window.OYUN && window.OYUN.gunleriCiz) window.OYUN.gunleriCiz(simdi, $("gunler")); } catch (e) {}
    katman("bekle", true);
    var iki = function (n) { return n < 10 ? "0" + n : "" + n; };
    var t = setInterval(function () {
      var k = acilis - simdi();
      if (k <= 0) { clearInterval(t); location.reload(); return; }
      yazi($("gun"), Math.floor(k / 864e5));
      yazi($("saat"), iki(Math.floor(k / 36e5) % 24));
      yazi($("dk"), iki(Math.floor(k / 6e4) % 60));
      yazi($("sn"), iki(Math.floor(k / 1e3) % 60));
    }, 500);
  }

  function giris() {
    var k = $("girisSatirlar"), L = C.giris || [];
    for (var i = 0; i < L.length; i++) { var p = document.createElement("p"); p.textContent = L[i]; k.appendChild(p); }
    katman("girisKatman", true);
    var ps = k.children;
    for (var j = 0; j < ps.length; j++) (function (p, j) { setTimeout(function () { sinifAc(p, "gor", true); }, 700 + j * 2600); })(ps[j], j);
    setTimeout(function () { katman("girisKatman", false); setTimeout(anilar, 600); }, 700 + ps.length * 2600 + 1500);
  }

  function anilar() {
    var l = $("duzListe"), F = C.fotograflar || [];
    for (var i = 0; i < F.length; i++) {
      var f = document.createElement("figure"); f.className = "duz-polaroid";
      var img = document.createElement("img"); img.alt = "";
      if (window.resimKucuk) (function (img, src) { window.resimKucuk(src).then(function (u) { img.src = u; }); })(img, F[i].foto);
      else img.src = F[i].foto;
      var cap = document.createElement("figcaption"), sp = document.createElement("span"), sm = document.createElement("small");
      sp.textContent = F[i].not || ""; sm.textContent = F[i].tarih || "";
      cap.appendChild(sp); cap.appendChild(sm); f.appendChild(img); f.appendChild(cap); l.appendChild(f);
    }
    var b = $("duzDevam"); yazi(b, Yz.mektupDevam);
    b.onclick = function () { katman("duzAnilar", false); mektup(); };
    katman("duzAnilar", true);
  }

  function mektup() {
    var m = $("mektupMetin"), L = C.mektup || [];
    yazi(document.querySelector(".mektup-tarih"), Yz.mektupTarih);
    m.innerHTML = "";
    for (var i = 0; i < L.length; i++) { var p = document.createElement("p"); p.textContent = L[i]; p.className = "gor"; m.appendChild(p); }
    if (C.imza) { var im = document.createElement("p"); im.className = "imza gor"; im.textContent = C.imza; m.appendChild(im); }
    var b = $("devam"); yazi(b, Yz.mektupDevam); sinifAc(b, "gor", true);
    b.onclick = function () { katman("mektupKatman", false); final(); };
    katman("mektupKatman", true);
  }

  function final() {
    yazi($("finalYazi"), C.final);
    var t = $("tekrar"); yazi(t, Yz.bastanIzle);
    var emin = 0;    // yanlışlıkla dokunulmasın: ikinci dokunuşta baştan
    t.onclick = function () {
      if (emin) { location.reload(); return; }
      emin = setTimeout(function () { emin = 0; yazi(t, Yz.bastanIzle); }, 3000);
      yazi(t, Yz.bastanEmin || Yz.bastanIzle);
    };
    katman("finalKatman", true);
  }
})();
