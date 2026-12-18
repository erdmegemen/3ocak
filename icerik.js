// ─────────────────────────────────────────────────────────────
//  İÇERİK — sitedeki bütün yazılar, fotoğraflar ve şarkı burada.
//  Sadece tırnak içindeki yazıları değiştirmen yeterli.
// ─────────────────────────────────────────────────────────────
/*  ÖNİZLEME (sadece senin için; README'de bilerek yazmıyor)
    Adresin sonuna ekle:
      ?tarih=2027-01-03                 o günün 21.00'i sayılır (ya da 2027-01-01, 2026-12-31…)
      ?tarih=2026-12-31T23:59:50%2B03:00   saatiyle (gece yarısı geçişini denemek için)
      ?tarih=2027-01-03&adim=anilar     bir sahneye atla: anilar | mektup | final | ev (ana ekran)
      ?sifirla=1                        kayıtlı kupon, oyun, kalp sayısı ve "final görüldü" bilgisini siler
                                        (?tarih ile birlikteyse sadece önizleme kayıtlarını; gerçek ziyarete dokunmaz)
    Önizlemede (?tarih varken) kayıtlar ayrı tutulur ("onizleme-" ön ekiyle), gerçek ziyareti etkilemez;
    üstte kırmızı bir şeritte hâlâ örnek duran içerikler listelenir (sadece önizlemede görünür).
    Final bir kez görüldükten sonraki ziyaretlerde site ana ekranla açılır; "baştan izle" her şeyi yeniden oynatır.
*/
window.ICERIK = {
  // Ona nasıl hitap ediyorsun?
  hitap: "Sevgilim",

  // Açılış anı (Türkiye saatiyle). Bu andan önce sadece geri sayım görünür.
  acilis: "2027-01-03T20:00:00+03:00",

  // ŞARKILAR: muzik/ klasöründeki mp3'ler sırayla çalar, aralarında yumuşak geçiş olur.
  // ("youtube" alanı sadece kaydın hangi videodan geldiğini not etmek için; site kullanmıyor.)
  // "not": listede şarkının altında görünen kısa cümlen (neden bu şarkı?). Boş bırakılabilir.
  // Dosyası olmayan şarkı otomatik atlanır. Sağ alttaki çalardan şarkı değiştirilebilir.
  sarkilar: [
    { youtube: ["Y0pdQU87dc8", "l2aox68JdOs"], dosya: "muzik/01.mp3", ad: "(Everything I Do) I Do It for You", sanatci: "Bryan Adams", not: "" },
    { youtube: ["3eT464L1YRA"], dosya: "muzik/02.mp3", ad: "Heaven", sanatci: "Bryan Adams", not: "" },
    { youtube: ["20UpB7XwQv4", "rslMMY64BVg", "jd-qI62gNJM"], dosya: "muzik/03.mp3", ad: "Wicked Game", sanatci: "Chris Isaak", not: "" },
    { youtube: ["yiEJFbiS9aU", "D0yHRqA0py8"], dosya: "muzik/04.mp3", ad: "Heaven in Your Eyes", sanatci: "Loverboy", not: "" },
    { youtube: ["9t5JIjrnkGw"], dosya: "muzik/05.mp3", ad: "Carry Me", sanatci: "Chris de Burgh", not: "" },
    { youtube: ["Cc8BGqfcXCI", "gTwn_LoH7ig", "izGwDsrQ1eQ"], dosya: "muzik/06.mp3", ad: "Careless Whisper", sanatci: "George Michael", not: "" },
    { youtube: ["FoGhN9r1L9o", "SXDofh8KecE", "zNBj4EV_hAo"], dosya: "muzik/07.mp3", ad: "Jesus to a Child", sanatci: "George Michael", not: "" },
    { youtube: ["2oMBNwv4OW4", "aYTA2lQIpnA"], dosya: "muzik/08.mp3", ad: "Kissing a Fool", sanatci: "George Michael", not: "" },
    { youtube: ["Jvt_yJwOiS4", "Td9KGMP8glE"], dosya: "muzik/09.mp3", ad: "Cowboys and Angels", sanatci: "George Michael", not: "" },
    { youtube: ["26Uo_l5Iipo", "7cALsFk-IfQ"], dosya: "muzik/10.mp3", ad: "K.", sanatci: "Cigarettes After Sex", not: "" },
    { youtube: ["DdI598gKkKw", "LlxOzikJ0a4"], dosya: "muzik/11.mp3", ad: "Apocalypse", sanatci: "Cigarettes After Sex", not: "" },
    { youtube: ["4PgOJwUCdIc", "tGv7CUutzqU"], dosya: "muzik/12.mp3", ad: "About You", sanatci: "The 1975", not: "" },
  ],
  // Şarkılar arası geçiş süresi (saniye): biri kısılırken diğeri açılır.
  gecisSuresi: 5,
  // Zarf açılınca hangi şarkıyla başlasın? (listedeki sıra, 1'den başlar) → 10 = K.
  acilisSarkisi: 10,
  // Final ekranında ("İyi ki doğdun") çalan şarkı. O an başka şarkı çalıyorsa yumuşakça buna geçer. 0 = kapalı.
  // Açılış ve final şarkısı beklerken (1-2 Ocak) hiç çalmaz; sadece 3 Ocak'ta duyulur.
  finalSarkisi: 10,
  // Beklerken (geri sayım ve oyunlar) müzik çalsın mı? İlk dokunuşta başlar.
  bekleyisteMuzik: true,
  // Beklerken hangi şarkılar dönsün? (sıra numaraları, ör. [2, 3, 5])
  // Boş bırakırsan açılış ve final şarkısı HARİÇ hepsi. O şarkılar beklerken hiç çalmaz; zarf açılınca başlar.
  bekleyisSarkilari: [],

  // Geri sayım ekranındaki yazılar
  bekleme: {
    baslik: "Henüz değil, yavrum…",
    alt: "3 Ocak akşamı saat 20.00'de açılacak. Biraz daha sabret.",
    dokun: "beklerken ekrana dokunabilirsin",
  },

  // Ekrana dokundukça kalpler çıkar. Toplam dokunma sayısı bu sayılara
  // ulaşınca küçük gizli notlar belirir (sayı telefonda saklanır, günler boyu birikir).
  gizliNotlar: [
    { sayi: 10, yazi: "Sabırsız olduğunu biliyordum 😄" },
    { sayi: 30, yazi: "Her kalp, seni düşündüğüm bir an." },
    { sayi: 60, yazi: "Bu kadar dokunduysan, sen de beni özledin." },
    { sayi: 100, yazi: "100 kalp! Yine de 3 Ocak'tan önce açılmıyor 🙃" },
    { sayi: 200, yazi: "Tamam, kabul. Ben de seni çok seviyorum." },
  ],

  // Sayfa açıkken yılbaşı gece yarısı geçilirse çıkan kısa mesaj (boşsa sadece kalpler uçar)
  yeniYilMesaji: "Mutlu yıllar ♥",

  // 1 ve 2 Ocak'ta açılan küçük ipuçları (tarih = o gün açılır)
  ipuclari: [
    { tarih: "2027-01-01T00:00:00+03:00", foto: "foto/1.svg", yazi: "Yeni yılın ilk günü. Bir şey hatırlatayım mı?" },
    { tarih: "2027-01-02T00:00:00+03:00", foto: "foto/2.svg", yazi: "Yarın. Söz." },
  ],

  // ── GÜNLÜK OYUNLAR ── her biri kendi tarihinde açılır, kazanınca bir kupon verir.
  oyunlar: {
    // (EK OYUN, isteğe bağlı) 31 Aralık: kalpleri yakala. İstemezsen bu bloğu komple silmen yeterli.
    // Kupon yazısı örnek: kendine göre değiştir.
    kalpler: {
      tarih: "2026-12-31T00:00:00+03:00",
      etiket: "31 Aralık",
      baslik: "Kalpleri yakala",
      ipucu: "Düşen kalplere dokun",
      hedef: 15,
      sayac: "{n} / {hedef} kalp",
      bitti: "Hepsini yakaladın. Benimki zaten sende.",
      kupon: { ikon: "🌙", baslik: "Bir dilek hakkı", alt: "Ne dilersen, bir kez." },
    },
    // 1 Ocak: bilgi yarışması. "dogru" = doğru seçeneğin sırası (0'dan başlar).
    yarisma: {
      tarih: "2027-01-01T00:00:00+03:00",
      baslik: "Bizi ne kadar tanıyorsun?",
      sorular: [
        { soru: "İlk buluşmamızda ne içmiştik?", secenekler: ["Kahve", "Çay", "Limonata", "Sıcak çikolata"], dogru: 0, not: "Ve sen kahveni bitiremeden konuşmaya dalmıştın." },
        { soru: "Sana ilk ne zaman 'seni seviyorum' dedim?", secenekler: ["Bir sabah", "Gece telefonda", "Yemekte", "Yürürken"], dogru: 1, not: "Sesim titriyordu, fark etmişsindir." },
        { soru: "Benim en sevdiğim halin hangisi?", secenekler: ["Gülerken", "Uykuluyken", "Kızgınken 😄", "Hepsi"], dogru: 3, not: "Kandırmaca soruydu. Hepsi." },
        { soru: "Birlikte en çok yapmak istediğim şey?", secenekler: ["Seyahat", "Film gecesi", "Yemek yapmak", "Seninle her şey"], dogru: 3, not: "Cevap hep bu olacak." },
      ],
      yanlis: ["Hmm, emin misin? 🤨", "Yaklaştın ama değil 😄", "Bunu unuttuğunu not ettim 📝", "Bir daha dene aşkım", "Sıcak… ama değil 🔥", "Bu cevaba gülümsedim ama yanlış 😌"],
      // Sonuç ekranındaki cümle. "oran" = ilk denemede bilinen soruların oranı (1 = hepsi, 0.5 = yarısı).
      sonuclar: [
        { oran: 1, yazi: "Hepsini ilk seferde bildin. Beni benden iyi tanıyorsun." },
        { oran: 0.5, yazi: "Fena değil! Unuttuklarını birlikte yeniden yaşarız." },
        { oran: 0, yazi: "Puanın hiç önemli değil, kalbin doğru yerde. ♥" },
      ],
      kupon: { ikon: "☕", baslik: "Yatağa kahvaltı", alt: "Bir sabah, sen uyanmadan." },
    },
    // 2 Ocak: anı eşleştirme (6 fotoğraf = 12 kart)
    hafiza: {
      tarih: "2027-01-02T00:00:00+03:00",
      baslik: "Anılarımızı eşleştir",
      fotolar: ["foto/1.svg", "foto/2.svg", "foto/3.svg", "foto/4.svg", "foto/5.svg", "foto/6.svg"],
      kupon: { ikon: "🎬", baslik: "Film gecesi", alt: "Film seçimi senden, battaniye ve patlamış mısır benden." },
    },
    // 3 Ocak: yıldızları birleştir (gün boyu, akşam 20.00'ye kadar)
    yildiz: {
      tarih: "2027-01-03T00:00:00+03:00",
      baslik: "Yıldızları birleştir",
      mesaj: "Gökyüzündeki her yıldızı tek tek birleştirsem, yine seni çizerdim.",
      kupon: { ikon: "💆", baslik: "Sınırsız masaj", alt: "Ne zaman istersen. İtiraz yok." },
    },
  },

  // ── DEFTER ŞİFRELERİ ── defterde sakladığın kelimeler (ör. altı çizili harfler).
  // Sitede 🗝️ düğmesine dokunup kelimeyi yazınca o kelimenin sırrı açılır.
  // Liste boşsa 🗝️ düğmesi hiç görünmez.
  // Büyük/küçük harf, boşluk ve Türkçe harfler önemsiz: "Kahve", "KAHVE", "kah ve" hepsi aynı;
  // ş=s, ç=c, ğ=g, ü=u, ö=o, ı=i sayılır.
  //   kod:    defterdeki kelime (zorunlu)
  //   tarih:  (isteğe bağlı) bu andan önce yazılırsa "henüz erken" der
  //   baslik: (isteğe bağlı) sırrın başlığı; fotoğraf varsa polaroidin altına yazılır
  //   yazi:   açılınca görünen yazı (yeni satır için \n)
  //   foto:   (isteğe bağlı) foto/ klasöründen bir fotoğraf
  //   sarki:  (isteğe bağlı) açılınca çalacak şarkının sırası (1'den başlar)
  // Örnek (başındaki // işaretlerini silip doldur):
  //   { kod: "kelime", tarih: "2027-01-01T00:00:00+03:00", baslik: "", yazi: "", foto: "foto/1.svg", sarki: 3 },
  sifreler: [
  ],

  // Zarf ekranı
  zarf: "Açmak için mühre basılı tut.",

  // Zarf açıldıktan sonra tek tek beliren cümleler
  giris: [
    "Bugün senin günün, canım aşkım.",
    "Ve ben bu yılı, seninle geçen günleri bir yere koymak istedim.",
    "Hazırsan başlayalım.",
  ],

  // Fotoğraflar: foto/ klasörüne koy, adını ve altına yazılacak notu yaz.
  fotograflar: [
    { foto: "foto/1.svg", not: "İlk fotoğrafımız", tarih: "Mart 2026" },
    { foto: "foto/2.svg", not: "O gün çok gülmüştük", tarih: "Nisan 2026" },
    { foto: "foto/3.svg", not: "Kaybolduğumuz yol", tarih: "Haziran 2026" },
    { foto: "foto/4.svg", not: "Deniz, güneş, sen", tarih: "Ağustos 2026" },
    { foto: "foto/5.svg", not: "Senin en sevdiğim halin", tarih: "Ekim 2026" },
    { foto: "foto/6.svg", not: "Yılbaşı", tarih: "Aralık 2026" },
  ],

  // Son mektup. Her satır ayrı paragraf olur. (Bunu kendin yaz!)
  mektup: [
    "Sevgilim,",
    "Buraya kendi cümlelerin gelecek.",
    "Kısa da olabilir, uzun da. Önemli olan senin sesin olması.",
  ],
  imza: "— Egemen",
  // Mektup açılınca bu şarkıya geçilsin mi? (sıra numarası; 0 = olduğu gibi devam)
  mektupSarkisi: 0,
  // Sesli mektup: kendi sesinle okuduğun kaydın yolu (ör. muzik/mektup.m4a). Boşsa "dinle" düğmesi görünmez.
  sesliMektup: "",

  // En son ekran
  final: "İyi ki doğdun aşkım ❤",
  // Finalde, beklerken kaç kalp gönderdiğini söyleyen cümle ({sayi} yerine sayı gelir)
  finalKalp: "Beklerken bana {sayi} kalp gönderdin. Hepsini aldım.",

  // GELECEĞE MEKTUP (isteğe bağlı): finalde ve ana ekranda kilitli küçük bir zarf görünür, tarihi gelince açılır.
  // Tarih ve metin boşsa hiç görünmez. Örnek: tarih: "2028-01-03", baslik: "Bir yıl sonra", metin: ["…", "…"]
  gelecekMektup: { tarih: "", baslik: "", metin: [] },

  // "ŞU AN AÇ" ZARFLARI (isteğe bağlı): ana ekranda düğmelerin altında küçük zarflar; dokununca mektup gibi açılır.
  // Açılan zarfın üstündeki kırmızı nokta kaybolur. Liste boşsa hiç görünmez. Örnek:
  //   acZarflari: [
  //     { baslik: "Beni özlediğinde", metin: ["…", "…"], ikon: "💌" },
  //     { baslik: "Uyuyamadığında", metin: ["…"], ikon: "🌙" },
  //   ],
  acZarflari: [],

  // BİRLİKTE SAYACI (isteğe bağlı): tarih yazılırsa (YYYY-MM-DD) ana ekranda başlığın altında kaç gündür birlikte
  // olduğunuz yazar, her gün kendiliğinden artar. Tarih boşsa görünmez.
  //   {gun} → toplam gün · {sure} → "1 yıl 3 ay 12 gün" gibi
  //   uzun: ikinci, daha küçük satır (boşsa görünmez). Örnek: tarih: "2024-05-17", uzun: "{sure}"
  birlikte: { tarih: "", yazi: "{gun} gündür birlikteyiz", uzun: "" },

  // ── SİTEDEKİ DİĞER KÜÇÜK YAZILAR ── ({...} olanlara otomatik değer gelir)
  yazilar: {
    kapiYazi: "Sana bir şey hazırladım",
    kapiAlt: "sesini aç ve ekrana dokun",
    ustTarih: "3 · I · MMXXVII",
    sayacBirimleri: ["gün", "saat", "dakika", "saniye"],   // geri sayımdaki rakamların altı
    sessiz: "sessiz",                // ses panelindeki düğme
    sesiAc: "sesi aç",               // sessizdeyken aynı düğme
    zarfaErkenDokunma: "Daha değil 🙃",
    kilitliOyun: "{gun} günü açılacak 🤫",
    gunEtiketleri: { yarisma: "1 Ocak", hafiza: "2 Ocak", yildiz: "3 Ocak" }, // (ek oyunun etiketi kendi bloğunda)
    kuponlarButonu: "kuponlar",
    fotoIpucu: "dokun · kaydır · telefonu eğ",
    fotoIpucuMasaustu: "dokun · kaydır",       // bilgisayarda (eğme yok)
    grafikKayip: "Görüntü bir an takıldı. Yenilemek için dokun.",
    mektupTarih: "3 Ocak 2027",
    mektupDevam: "devam",
    mektupDokun: "devam etmek için dokun",
    sesliDinle: "dinle",
    sesliDur: "durdur",
    bastanIzle: "baştan izle",
    finalKuponlar: "kuponların",
    yarismaDogruVarsayilan: "Doğru! ♥",
    hafizaBaslangic: "Aynı anıyı bul",
    hafizaHamle: "{hamle} hamle",
    hafizaBitti: "{hamle} hamlede bitirdin! Hafızana hayranım.",
    hafizaCift: "{bulunan} / {toplam} anı",
    yarismaSiradaki: "sıradaki",
    yarismaSonucuGor: "sonucu gör",
    yarismaSkor: "{dogru} / {toplam}",
    yarismaSkorAlt: "ilk denemede bildiklerin",
    yildizBaslangic: "Parlayan yıldızdan başla, sırayla dokun",
    yildizDevam: "Sıradakine dokun ya da parmağını gezdir",
    kuponKazandin: "Bir kupon kazandın!",
    kuponKaydedildi: "Kuponların kaydedildi. İstediğin zaman kullanabilirsin.",
    kuponTamam: "tamam",
    kuponlarBaslik: "Aşk kuponların",
    kuponYok: "Henüz kupon yok. Günlük oyunları oyna!",
    kuponKullan: "Kullanmak için ekran görüntüsünü bana göster 😌",
    kuponDamga: "KUPON",
    kuponNo: "№ {no}",
    kuponMuhur: "geçerli ♥",
    kuponunuAl: "kuponunu al 🎟️",
    kuponAcIpucu: "açmak için dokun",
    kuponZaten: "Bu kupon zaten sende 😌",
    tekrarOyna: "tekrar oyna",
    sarkiListesiBaslik: "Sana söylemek istediğim şarkılar",
    // ana ekran: final bir kez görüldükten sonraki ziyaretlerde açılır
    evAlt: "",                       // başlığın altında küçük bir cümle (boşsa görünmez)
    evMektup: "Mektup",
    evAnilar: "Anılar",
    evKuponlar: "Kuponlar",
    evSarkilar: "Şarkılar",
    evOyunlar: "Oyunlar",
    evGeri: "geri dön",              // mektubun altında, ana ekrana döner
    evDon: "‹ geri",                 // anılarda sol üstte
    // geleceğe mektup düğmesi ({tarih} → "3 Ocak 2028'de")
    gelecekKilitli: "{tarih} açılır",
    gelecekAcik: "bir mektup daha",
    gelecekErken: "Daha değil. O gün gelince açılır.",

    // defter şifreleri ve oyun listesi (oyunlar.js)
    sirButonu: "şifre",
    sirBaslik: "Defterdeki sır",
    sirAlt: "Defterde saklı bir kelime buldun mu? Buraya yaz.",
    sirYerTutucu: "· · · · ·",
    sirAc: "aç",
    sirBos: "Önce bir kelime yaz ✍️",
    sirYanlis: ["Bu anahtar bu kilide uymadı 🙃", "Defteri bir daha incele 📖", "Neredeyse… ama değil 🤏", "Bu sır biraz daha saklanmak istiyor 🤫"],
    sirErken: "Doğru kelime! Ama bu sır {gun} günü açılacak 🤫",
    sirAcildi: "Kilit açıldı ♥",
    sirTekrar: "Bu sırrı zaten açmıştın ♥",
    sirlarListe: "açtığın sırlar",
    sirNo: "Sır № {no}",
    sirSarki: "♪ {ad}",
    geri: "‹ geri",
    oyunlarBaslik: "Oyunlar",
    oyunlarKuponlar: "Aşk kuponların ({n})",
    oyunlarSirlar: "Defterdeki sırlar ({n})",

    // final: kalp oluştuktan bir süre sonra beliren ipucu (ilk dokunuşta kaybolur; boşsa hiç görünmez)
    finalDokun: "kalbe kalp göndermek için dokun",

    // oyun cilası (oyunlar.js): seri, en iyi skor, küçük geri bildirimler
    kalplerSeri: "seri ×{n}",               // kalpleri yakala: kaçırmadan üst üste yakalayınca
    kalplerEnSeri: "Üst üste en çok {n} kalp yakaladın",
    yeniRekor: "Yeni rekor! ✨",
    hafizaMod: "{n} çift",                  // hafıza oyunu mod düğmeleri
    hafizaEnIyi: "en iyi: {hamle} hamle",
    hafizaYakin: "Eşini az önce görmüştün 👀",
    hafizaSeri: "Üst üste {n}! ♥",
    yarismaSoru: "Soru {n} / {toplam}",

    // akış düzeltmeleri
    kapiYaziTekrar: "Tekrar hoş geldin ♥",     // final bir kez görüldükten sonraki ziyaretlerde kapı (boşsa kapiYazi)
    kapiAltTekrar: "seni bekliyordum · ekrana dokun",
    kapiDevam: "Kaldığın yerden devam edelim ♥",   // 3 Ocak'ta hikâye yarıda kaldıysa (sayfa yenilendi/kapandı)
    kapiDevamAlt: "ekrana dokun",
    kapiBastan: "baştan başla",               // aynı kapıda: zarftan yeniden
    kaldiginYer: "kaldığın yerden ♥",         // devam edince kısa not
    vakitGeldi: "Vakit geldi ♥",              // 20.00 olduğu an geri sayımın başlığı
    vakitGeldiNot: "Vakit geldi ♥ zarfın hazır",  // o an bir oyun açıksa
    bastanEmin: "emin misin? tekrar dokun",   // "baştan izle"ye ilk dokunuşta
    evFinal: "İyi ki doğdun",                 // ana ekranda: final kalbini yeniden izle

    // ana ekran eklentileri
    evZarflar: "şu an aç",                    // "şu an aç" zarflarının üstündeki küçük başlık (boşsa görünmez)
    zarfAcildi: "açıldı",                     // açılmış zarfın ekran okuyucu etiketi
    birlikteBirimler: ["yıl", "ay", "gün"],   // {sure} içinde: "1 yıl 3 ay 12 gün"

    // kupon cüzdanı
    kuponDokunIpucu: "Bir kupona dokun, büyüsün. Ekran görüntüsünü bana göster 😌",  // kupon listesinin altında
    kuponKullandim: "kullandım ✓",            // büyük kupon görünümünde
    kuponEmin: "emin misin? tekrar dokun",    // "kullandım"a ilk dokunuşta
    kuponKullanildi: "KULLANILDI",            // kırmızı damga
    kuponKullanildiNot: "Kullanıldı · {tarih} ♥",
    kuponGeriAl: "geri al",                   // yanlışlıkla basıldıysa damgayı kaldırır
    kuponGeriAlindi: "Damga kaldırıldı, kupon yine geçerli ♥",
    kuponlaraDon: "‹ kuponlar",
    kuponAria: "{baslik} kuponu, № {no}. Büyütmek için dokun",
    kuponAriaKullanildi: "{baslik} kuponu, № {no}, {tarih} tarihinde kullanıldı",
    kuponYokAlt: "Her oyunun sonunda bir kupon saklı 🎟️",
  },
};
