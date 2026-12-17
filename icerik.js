// ─────────────────────────────────────────────────────────────
//  İÇERİK — sitedeki bütün yazılar, fotoğraflar ve şarkı burada.
//  Sadece tırnak içindeki yazıları değiştirmen yeterli.
// ─────────────────────────────────────────────────────────────
window.ICERIK = {
  // Ona nasıl hitap ediyorsun?
  hitap: "Sevgilim",

  // Açılış anı (Türkiye saatiyle). Bu andan önce sadece geri sayım görünür.
  acilis: "2027-01-03T20:00:00+03:00",

  // Şarkı: mp3 dosyasını muzik/ klasörüne "sarki.mp3" adıyla koy.
  sarki: "muzik/sarki.mp3",
  sarkiAdi: "Bizim şarkımız",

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

  // 1 ve 2 Ocak'ta açılan küçük ipuçları (tarih = o gün açılır)
  ipuclari: [
    { tarih: "2027-01-01T00:00:00+03:00", foto: "foto/1.svg", yazi: "Yeni yılın ilk günü. Bir şey hatırlatayım mı?" },
    { tarih: "2027-01-02T00:00:00+03:00", foto: "foto/2.svg", yazi: "Yarın. Söz." },
  ],

  // Zarf ekranı
  zarf: "Sana küçük bir şey hazırladım. Sesini aç ve dokun.",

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

  // En son ekran
  final: "İyi ki doğdun aşkım ❤",
};
