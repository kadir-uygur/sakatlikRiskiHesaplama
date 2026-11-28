# Sakatlanma Riski ve Rehabilitasyon Takip

Sporcuların antrenman yükünü takip edip basit bir risk göstergesi (ACWR) sunan,
sakatlanma sonrası rehabilitasyon sürecini faz faz izleyen, backend'siz bir
web uygulaması. Tüm veriler yalnızca kullanıcının kendi tarayıcısında
(localStorage) tutulur — hiçbir veri sunucuya gönderilmez.

> Bu araç bir tahmin aracıdır, tıbbi tavsiye yerine geçmez.

## Durum: Hafta 3 — Faz Bazlı Rehabilitasyon Modülü

- [x] Sayfa iskeleti (Ana Panel / Antrenman / Rehab) ve sekme navigasyonu
- [x] localStorage veri katmanı (`getData` / `saveData`)
- [x] Antrenman girişi doğrulama kuralları (süre, RPE sınırları, gelecek tarih engeli)
- [x] Olağan dışı yük sıçraması uyarısı (son haftaya göre %50+)
- [x] Gizlilik uyarı banner'ı
- [x] ACWR (Acute:Chronic Workload Ratio) risk skoru hesaplama
- [x] Son 4 haftalık yük grafiği (Chart.js)
- [x] Masaüstü için sidebar + iki sütunlu responsive düzen
- [x] Faz bazlı rehabilitasyon modülü (Ağrı Kontrolü → Hareket Açıklığı → Kuvvet → Spora Dönüş)
- [x] Sakatlanma türüne özel egzersiz şablonları (6 yaygın tür + genel yedek seçenek)
- [x] Her faz için önerilen haftalık sıklık bilgisi
- [x] Koyu/Açık mod (tercih bu tarayıcıda hatırlanır)
- [x] Antrenman ve rehab kayıtlarını silme (✕ / 🗑 butonları)
- [x] Favicon, apple-touch-icon ve sosyal medya paylaşım görseli (og-image.png)
- [x] Meta açıklama ve Open Graph etiketleri (LinkedIn/sosyal medya önizlemesi için)
- [x] alert()/confirm() yerine toast bildirimleri (silme onayı hariç)
- [x] Chart.js CDN'den yüklenemezse sayfanın geri kalanını bozmayan bir hata mesajı
- [x] Mobilde input'lara odaklanınca oluşan istenmeyen yakınlaştırma (zoom) sorunu giderildi
- [x] Mobil alt menü büyütüldü (ikon + daha büyük dokunma alanı) ve iPhone güvenli alan (safe-area) desteği eklendi — önceki haliyle en alttaki bazı butonlar menünün arkasında kalıp tıklanamıyordu
- [x] "Aktif Rehab" sayacı düzeltildi (artık sadece tamamlanmamış programları sayıyor)
- [x] Rehab kartında sakatlanma başlangıç tarihi gösteriliyor
- [x] Nabız Bölgesi Hesaplayıcı (Karvonen formülü) — yaş ve dinlenik nabza dayalı 5 antrenman bölgesi
- [ ] Her egzersiz için açıklayıcı kısa metin (sırada)
- [ ] Verilerimi İndir/Yükle (JSON yedekleme) (Hafta 4)
- [ ] GitHub Pages yayını (Hafta 4)

## Nabız Bölgesi Hesaplayıcı Neden Ayrı Tutuldu?

Projenin ilk planlama aşamasında "yaş/kilo gibi profil bilgilerini ACWR'ye de
katalım mı" sorusu gündeme geldi. Bilinçli olarak **hayır** dendi: ACWR zaten
kişinin kendi antrenman geçmişiyle normalize olan bir orandır, literatürde vücut
ölçüsüne göre ayarlanmaz — böyle bir şey yapmak literatür dışı, uydurma bir
kişiselleştirme olurdu. Bunun yerine, yaş ve dinlenik nabız bilgisi **sadece**
Karvonen formülüyle nabız bölgesi hesaplamak için matematiksel olarak gerçekten
gerekli olduğu bu modülde kullanılıyor. İki özellik birbirine hiç karışmıyor.

## Rehabilitasyon Modülü Nasıl Çalışıyor?

Kullanıcı yeni bir kayıt oluştururken serbest metin yerine **önceden tanımlı bir
sakatlanma türü** seçer (Hamstring, Patellar Tendinopati, Ayak Bileği, Aşil,
Omuz/Rotator Manşet, Bel/Lumbopelvik, veya Diğer/Genel). Her tür, literatürde o
bölge için öne çıkan egzersizlerle 4 faza (Ağrı Kontrolü → Hareket Açıklığı →
Kuvvet → Spora Dönüş) ayrılmış kendi şablonuna sahiptir — örneğin bir omuz
sakatlığına koşu/merdiven önerilmez, bir ayak bileği sakatlığına rotator manşet
egzersizi önerilmez.

Kullanıcı her gün aktif fazdaki egzersizleri işaretleyip bir ağrı seviyesi (0-10)
girer. Son 7 günün ortalama ağrı seviyesi 3'ün altında/eşit olduğunda bir sonraki
faz otomatik olarak açılır. Önceki fazlar "tamamlandı", sonraki fazlar "kilitli"
olarak gösterilir (ama egzersiz içerikleri önizleme amacıyla görünür kalır).

> Egzersiz şablonları literatür taramasıyla derlenmiştir ama genel bir rehberdir,
> kişiye özel bir fizyoterapi reçetesinin yerini tutmaz. Her egzersize kısa bir
> açıklama eklemek ve kapsamı daha fazla sakatlanma türüne genişletmek, uygulamanın
> deneme sürecinde planlanan bir sonraki adımdır.

## Risk Skoru Nasıl Hesaplanıyor?

**ACWR (Acute:Chronic Workload Ratio)** = son 7 günün günlük ortalama yükü ÷ son 28 günün
günlük ortalama yükü. Yük = antrenman süresi (dk) × RPE (algılanan zorluk, 1-10).
Literatürde 0.8–1.3 arası "güvenli bölge", 1.5 üstü "yüksek risk" olarak kabul edilir
(Gabbett'in çalışmaları referans alınmıştır). Güvenilir bir skor için en az 7 günlük
antrenman geçmişi gerekir; aksi halde "Veri Yetersiz" gösterilir.

> Bu skor bir tahmin aracıdır, kesin bir teşhis değildir.

## Literatür Dayanağı

Bu projenin bazı tasarım kararları aşağıdaki akademik kaynaktan destek almaktadır:

> Öniz, M. & Göçer, İ. (2024). Yapay Zeka Destekli Mobil Uygulamaların Spor
> Sakatlanmalarının Önlenmesinde Etkisi. *Journal of Exercise and Sport Sciences
> Research (JOINESR), 4*(2), 74-92.

Bu derlemeden çıkarılan ve projeye yansıtılan noktalar:

- **Veri gizliliği:** İncelenen YZ destekli uygulamaların yaygınlaşmasını sınırlayan en
  önemli etkenlerden birinin veri güvenliği/etik kaygıları olduğu belirtiliyor. Bu
  projenin backend'siz, tüm verinin yalnızca kullanıcının tarayıcısında (localStorage)
  tutulduğu mimarisi bu kaygıyı en baştan ortadan kaldırmak için tercih edilmiştir.
- **Rekabetçi/sosyal özelliklerin riski artırması:** Derlemede, Strava gibi sosyal
  karşılaştırma içeren uygulamaların kullanıcıları aşırı zorlayarak sakatlanma riskini
  artırabildiği aktarılıyor. Bu nedenle projede bilinçli olarak hiçbir sosyal
  karşılaştırma/skor tablosu özelliği bulunmamaktadır.
- **YZ'nin etkinliğinin literatürde net olmaması:** Derlemede incelenen uygulamaların
  bir kısmının sakatlanma tahmininde etkili bulunurken bir kısmının geleneksel
  yöntemlerin gerisinde kaldığı raporlanıyor. Bu nedenle proje, "YZ destekli" gibi
  abartılı bir iddia yerine, literatürde kabul görmüş, açıklanabilir bir kural tabanlı
  yöntem (ACWR) kullanmayı tercih etmiştir.

## Dosya Yapısı

```
index.html       -> sayfa iskeleti (3 görünüm + gizlilik banner)
css/style.css     -> tüm stiller
js/app.js         -> veri katmanı, doğrulama, navigasyon, form mantığı
```

## Çalıştırma

Backend gerekmez — `index.html` dosyasını tarayıcıda açmak yeterli,
ya da VS Code'da "Live Server" eklentisiyle çalıştırılabilir.
