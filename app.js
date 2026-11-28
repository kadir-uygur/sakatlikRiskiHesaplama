/* ============================================================
   SAKATLANMA RİSKİ VE REHABİLİTASYON TAKİP — Hafta 1-3
   Veri katmanı + doğrulama + navigasyon + ACWR risk skoru + grafik
   + faz bazlı rehabilitasyon modülü
   ============================================================ */

const STORAGE_KEY = 'sakatlanmaRiskTakipVerisi';
const PRIVACY_SEEN_KEY = 'gizlilikUyarisiGorundu';

function benzersizId(onEk) {
  return `${onEk}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

/* ----------------------------------------------------------
   TOAST BİLDİRİMİ
   alert() yerine kullanılan, kendiliğinden kaybolan küçük
   bir bildirim kutusu.
   ---------------------------------------------------------- */

function toastGoster(mesaj, tur = 'bilgi') {
  const konteyner = document.getElementById('toast-container');
  if (!konteyner) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${tur}`;
  toast.textContent = mesaj;
  konteyner.appendChild(toast);

  setTimeout(() => toast.classList.add('toast-gorunur'), 10);
  setTimeout(() => {
    toast.classList.remove('toast-gorunur');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

/* ----------------------------------------------------------
   VERİ KATMANI
   ---------------------------------------------------------- */

function varsayilanVeri() {
  return {
    // Not: profil SADECE Nabız Bölgesi Hesaplayıcı (Karvonen formülü)
    // için tutulur — ACWR hesaplamasına hiçbir şekilde karışmaz,
    // çünkü ACWR zaten kişinin kendi geçmişiyle normalize olur.
    profil: { yas: null, dinlenikNabiz: null },
    gecmisSakatlanmalar: [],
    antrenmanYukleri: [],      // { tarih, sureDk, rpe, yuk, anormalMi }
    rehabProgramlari: []
  };
}

function getData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return varsayilanVeri();
    const parsed = JSON.parse(raw);
    // Eksik alanları varsayılanla tamamla (ileride yeni alan eklenirse eski veriler bozulmasın).
    // profil ayrıca kendi içinde birleştirilir, yoksa eski bir profil
    // şekli varsa yeni alanlar (örn. dinlenikNabiz) kaybolabilirdi.
    return {
      ...varsayilanVeri(),
      ...parsed,
      profil: { ...varsayilanVeri().profil, ...(parsed.profil || {}) }
    };
  } catch (err) {
    console.error('Veri okunurken hata oluştu, varsayılan veriye dönülüyor:', err);
    return varsayilanVeri();
  }
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Veri kaydedilirken hata oluştu (localStorage dolu veya kapalı olabilir):', err);
    return false;
  }
}

/* ----------------------------------------------------------
   DOĞRULAMA KURALLARI
   Hatalı veri risk hesaplamasını bozabileceği için
   antrenman girişleri burada sıkı tutuluyor.
   ---------------------------------------------------------- */

function antrenmanGirisiniDogrula(tarih, sureDk, rpe) {
  if (!tarih) {
    return { gecerli: false, hata: 'Lütfen bir tarih seçin.' };
  }

  const bugun = new Date();
  bugun.setHours(23, 59, 59, 999);
  const girilenTarih = new Date(tarih);
  if (girilenTarih > bugun) {
    return { gecerli: false, hata: 'Gelecek bir tarih için kayıt girilemez.' };
  }

  const sure = Number(sureDk);
  if (!Number.isFinite(sure) || sure <= 0) {
    return { gecerli: false, hata: 'Antrenman süresi 0\'dan büyük bir sayı olmalı.' };
  }
  if (sure > 300) {
    return { gecerli: false, hata: 'Süre 300 dakikayı aşıyor, lütfen kontrol edin.' };
  }

  const rpeDeger = Number(rpe);
  if (!Number.isFinite(rpeDeger) || rpeDeger < 1 || rpeDeger > 10) {
    return { gecerli: false, hata: 'RPE değeri 1 ile 10 arasında olmalı.' };
  }

  return { gecerli: true, hata: null };
}

/**
 * Son 7 günün ortalama yüküne göre yeni girilen değerin
 * olağan dışı bir sıçrama olup olmadığını kontrol eder.
 * Bu, risk skorunu bozabilecek hatalı/anormal girişleri
 * kullanıcıya göstermek içindir — veriyi otomatik reddetmez.
 */
function anormalSicramaMi(yeniYuk, antrenmanYukleri) {
  const yediGunOnce = new Date();
  yediGunOnce.setDate(yediGunOnce.getDate() - 7);

  const sonHaftaYukleri = antrenmanYukleri
    .filter(k => new Date(k.tarih) >= yediGunOnce)
    .map(k => k.yuk);

  if (sonHaftaYukleri.length === 0) return false; // karşılaştıracak veri yok

  const ortalama = sonHaftaYukleri.reduce((a, b) => a + b, 0) / sonHaftaYukleri.length;
  if (ortalama === 0) return false;

  const sicramaOrani = yeniYuk / ortalama;
  return sicramaOrani >= 1.5; // %50+ sıçrama
}

/* ----------------------------------------------------------
   GİZLİLİK BANNER
   ---------------------------------------------------------- */

function gizlilikBannerKontrolEt() {
  const banner = document.getElementById('privacy-banner');
  const gorundu = localStorage.getItem(PRIVACY_SEEN_KEY);
  if (!gorundu) {
    banner.hidden = false;
  }
}

function gizlilikBannerKapat() {
  const banner = document.getElementById('privacy-banner');
  banner.hidden = true;
  localStorage.setItem(PRIVACY_SEEN_KEY, 'true');
}

/* ----------------------------------------------------------
   NAVİGASYON (sekmeler arası geçiş)
   ---------------------------------------------------------- */

function viewGoster(viewAdi) {
  document.querySelectorAll('.view').forEach(el => { el.hidden = true; });
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));

  document.getElementById('view-' + viewAdi).hidden = false;
  document.querySelector(`.tab-btn[data-view="${viewAdi}"]`).classList.add('active');

  window.location.hash = viewAdi;
}

function navigasyonuBaglat() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => viewGoster(btn.dataset.view));
  });

  const baslangicView = window.location.hash.replace('#', '') || 'dashboard';
  viewGoster(['dashboard', 'antrenman', 'rehab', 'nabiz'].includes(baslangicView) ? baslangicView : 'dashboard');
}

/* ----------------------------------------------------------
   ANTRENMAN GÜNLÜĞÜ FORMU
   ---------------------------------------------------------- */

function yukPreviewGuncelle() {
  const sure = Number(document.getElementById('input-sure').value);
  const rpe = Number(document.getElementById('input-rpe').value);
  const preview = document.getElementById('yuk-preview-text');

  if (sure > 0 && rpe > 0) {
    preview.textContent = `${sure} × ${rpe} = ${sure * rpe}`;
  } else {
    preview.textContent = '—';
  }
}

function antrenmanFormunuBaglat() {
  const form = document.getElementById('antrenman-form');
  const rpeInput = document.getElementById('input-rpe');
  const rpeValueLabel = document.getElementById('rpe-value');
  const sureInput = document.getElementById('input-sure');
  const errorBox = document.getElementById('form-error');
  const warningBox = document.getElementById('form-warning');

  // Bugünün tarihini varsayılan olarak doldur
  document.getElementById('input-tarih').valueAsDate = new Date();

  rpeInput.addEventListener('input', () => {
    rpeValueLabel.textContent = rpeInput.value;
    yukPreviewGuncelle();
  });
  sureInput.addEventListener('input', yukPreviewGuncelle);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    warningBox.hidden = true;

    const tarih = document.getElementById('input-tarih').value;
    const sure = sureInput.value;
    const rpe = rpeInput.value;

    const dogrulama = antrenmanGirisiniDogrula(tarih, sure, rpe);
    if (!dogrulama.gecerli) {
      errorBox.textContent = dogrulama.hata;
      errorBox.hidden = false;
      return;
    }

    const yuk = Number(sure) * Number(rpe);
    const data = getData();

    const anormal = anormalSicramaMi(yuk, data.antrenmanYukleri);
    if (anormal) {
      warningBox.textContent = 'Bu veri olağan dışı görünüyor (son haftaya göre büyük bir sıçrama). Lütfen süre ve RPE değerlerini kontrol edin.';
      warningBox.hidden = false;
      // Not: Uyarıyı gösteriyoruz ama veriyi engellemiyoruz —
      // karar kullanıcıda, çünkü gerçek bir sıçrama da olabilir.
    }

    data.antrenmanYukleri.push({ id: benzersizId('tr'), tarih, sureDk: Number(sure), rpe: Number(rpe), yuk, anormalMi: anormal });
    saveData(data);

    form.reset();
    document.getElementById('input-tarih').valueAsDate = new Date();
    rpeInput.value = 5;
    rpeValueLabel.textContent = '5';
    yukPreviewGuncelle();

    antrenmanListesiniRenderla();
    anaPaneliRenderla();
  });
}

function antrenmanListesiniRenderla() {
  const liste = document.getElementById('antrenman-list');
  const data = getData();
  const kayitlar = [...data.antrenmanYukleri].sort((a, b) => new Date(b.tarih) - new Date(a.tarih)).slice(0, 10);

  if (kayitlar.length === 0) {
    liste.innerHTML = '<li class="placeholder-text">Henüz kayıt yok</li>';
    return;
  }

  liste.innerHTML = kayitlar.map(k => {
    // Hafta 3 öncesinden kalma kayıtlarda id olmayabilir —
    // o yüzden yedek olarak asıl dizideki index'i de taşıyoruz.
    const yedekIndex = data.antrenmanYukleri.indexOf(k);
    return `
    <li data-entry-id="${k.id || ''}" data-entry-index="${yedekIndex}">
      <span>${k.tarih} · ${k.sureDk} dk · RPE ${k.rpe}</span>
      <span class="simple-list-right">
        <strong>${k.yuk}${k.anormalMi ? ' ⚠️' : ''}</strong>
        <button type="button" class="list-delete-btn" title="Kaydı sil" aria-label="Kaydı sil">✕</button>
      </span>
    </li>`;
  }).join('');
}

function antrenmanKaydiniSil(entryId, yedekIndex) {
  const data = getData();
  if (entryId) {
    data.antrenmanYukleri = data.antrenmanYukleri.filter(k => k.id !== entryId);
  } else if (Number.isInteger(yedekIndex) && yedekIndex >= 0) {
    data.antrenmanYukleri.splice(yedekIndex, 1);
  } else {
    return;
  }
  saveData(data);
}

function antrenmanListesiniBaglat() {
  const liste = document.getElementById('antrenman-list');
  liste.addEventListener('click', (e) => {
    if (!e.target.classList.contains('list-delete-btn')) return;
    const li = e.target.closest('li[data-entry-id]');
    if (!li) return;
    antrenmanKaydiniSil(li.dataset.entryId || null, Number(li.dataset.entryIndex));
    antrenmanListesiniRenderla();
    anaPaneliRenderla();
    toastGoster('Kayıt silindi.');
  });
}

/* ----------------------------------------------------------
   ACWR RİSK SKORU (Hafta 2)
   Acute:Chronic Workload Ratio — Gabbett'in literatürde kabul
   gören yöntemi: son 7 günün günlük yük ortalaması /
   son 28 günün günlük yük ortalaması.
   Not: Bu bir tahmin aracıdır, kesin bir teşhis değildir.
   ---------------------------------------------------------- */

function acwrHesapla(antrenmanYukleri) {
  if (!antrenmanYukleri || antrenmanYukleri.length === 0) return null;

  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);

  const yediGunOnce = new Date(bugun);
  yediGunOnce.setDate(bugun.getDate() - 6); // bugün dahil son 7 gün

  const yirmisekizGunOnce = new Date(bugun);
  yirmisekizGunOnce.setDate(bugun.getDate() - 27); // bugün dahil son 28 gün

  const kronikYukler = antrenmanYukleri.filter(k => {
    const t = new Date(k.tarih);
    return t >= yirmisekizGunOnce && t <= bugun;
  });

  // Güvenilir bir oran için en az 7 günlük geçmiş isteriz,
  // yoksa oran yanıltıcı olabilir (tek bir güne dayanır).
  const ilkKayitTarihi = antrenmanYukleri.reduce((enEski, k) => {
    const t = new Date(k.tarih);
    return t < enEski ? t : enEski;
  }, bugun);
  const gecmisGunSayisi = Math.floor((bugun - ilkKayitTarihi) / 86400000) + 1;
  if (gecmisGunSayisi < 7 || kronikYukler.length === 0) return null;

  const akutYukler = antrenmanYukleri.filter(k => {
    const t = new Date(k.tarih);
    return t >= yediGunOnce && t <= bugun;
  });

  const akutToplam = akutYukler.reduce((a, b) => a + b.yuk, 0);
  const kronikToplam = kronikYukler.reduce((a, b) => a + b.yuk, 0);

  const akutGunlukOrt = akutToplam / 7;
  const kronikGunlukOrt = kronikToplam / 28;

  if (kronikGunlukOrt === 0) return null;

  return akutGunlukOrt / kronikGunlukOrt;
}

/**
 * ACWR oranını literatürdeki kabul görmüş aralıklara göre
 * yorumlar. Sınıflar kesin bir teşhis değil, bir göstergedir.
 */
function acwrDurumuDegerlendir(oran) {
  if (oran === null) {
    return {
      etiket: 'Veri Yetersiz',
      aciklama: 'Güvenilir bir risk skoru için en az 7 günlük antrenman geçmişi gerekir.',
      sinif: 'risk-yetersiz'
    };
  }
  if (oran < 0.8) {
    return {
      etiket: 'Düşük Yük',
      aciklama: `Oran: ${oran.toFixed(2)} · yükünüz düşük, antrenmanı kademeli artırabilirsiniz.`,
      sinif: 'risk-guvenli'
    };
  }
  if (oran <= 1.3) {
    return {
      etiket: 'Güvenli Bölge',
      aciklama: `Oran: ${oran.toFixed(2)} · önerilen aralık 0.8–1.3`,
      sinif: 'risk-guvenli'
    };
  }
  if (oran < 1.5) {
    return {
      etiket: 'Dikkat',
      aciklama: `Oran: ${oran.toFixed(2)} · yük artışı hızlanıyor, dinlenmeye özen gösterin.`,
      sinif: 'risk-dikkat'
    };
  }
  return {
    etiket: 'Yüksek Risk',
    aciklama: `Oran: ${oran.toFixed(2)} · ani yük artışı sakatlanma riskiyle ilişkilendiriliyor.`,
    sinif: 'risk-yuksek'
  };
}

/**
 * Son N haftanın toplam yükünü hesaplar (grafik için).
 * Döndürülen dizi en eski haftadan en yeniye doğru sıralıdır.
 */
function haftalikYukVerisiHesapla(antrenmanYukleri, haftaSayisi = 4) {
  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);

  const sonuc = [];
  for (let i = haftaSayisi - 1; i >= 0; i--) {
    const haftaBitis = new Date(bugun);
    haftaBitis.setDate(bugun.getDate() - i * 7);
    const haftaBaslangic = new Date(haftaBitis);
    haftaBaslangic.setDate(haftaBitis.getDate() - 6);

    const toplam = antrenmanYukleri
      .filter(k => {
        const t = new Date(k.tarih);
        return t >= haftaBaslangic && t <= haftaBitis;
      })
      .reduce((a, b) => a + b.yuk, 0);

    sonuc.push(toplam);
  }
  return sonuc;
}

let yukGrafigi = null; // Chart.js örneğini tutar, yeniden çizerken eskisini yok etmek için

function yukGrafiginiCiz(antrenmanYukleri) {
  const canvas = document.getElementById('load-chart-canvas');
  const bosMesaj = document.getElementById('load-chart-empty');

  const haftalikVeri = haftalikYukVerisiHesapla(antrenmanYukleri, 4);
  const toplamVeri = haftalikVeri.reduce((a, b) => a + b, 0);

  if (toplamVeri === 0) {
    canvas.hidden = true;
    bosMesaj.hidden = false;
    return;
  }

  // Chart.js bir CDN'den yükleniyor; çevrimdışıysa veya CDN
  // engellenmişse window.Chart tanımsız kalır — bu durumda
  // sayfanın geri kalanını bozmadan anlaşılır bir mesaj gösteririz.
  if (typeof Chart === 'undefined') {
    canvas.hidden = true;
    bosMesaj.hidden = false;
    bosMesaj.textContent = 'Grafik kütüphanesi yüklenemedi (çevrimdışı olabilirsiniz). Diğer özellikler normal çalışır.';
    return;
  }

  canvas.hidden = false;
  bosMesaj.hidden = true;

  try {
    if (yukGrafigi) {
      yukGrafigi.destroy();
    }

    yukGrafigi = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['4 hafta önce', '3 hafta önce', '2 hafta önce', 'Bu hafta'],
        datasets: [{
          data: haftalikVeri,
          backgroundColor: ['#99F6E4', '#5EEAD4', '#2DD4BF', '#0F766E'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { font: { size: 10 } } },
          x: { ticks: { font: { size: 10 } } }
        }
      }
    });
  } catch (err) {
    console.error('Grafik çizilirken hata oluştu:', err);
    canvas.hidden = true;
    bosMesaj.hidden = false;
    bosMesaj.textContent = 'Grafik şu an gösterilemiyor.';
  }
}

/* ----------------------------------------------------------
   REHABİLİTASYON MODÜLÜ (Hafta 3)
   Her sakatlanma kaydına 4 fazlı bir program bağlanır:
   Ağrı Kontrolü → Hareket Açıklığı → Kuvvet → Spora Dönüş.
   Bir sonraki faz, aktif fazda son 7 günün ortalama ağrı
   seviyesi belirli bir eşiğin altındaysa otomatik açılır.
   Not: Bu basit kural literatürdeki genel rehabilitasyon
   mantığını yansıtır, kişiye özel tıbbi bir programın
   yerini tutmaz.
   ---------------------------------------------------------- */

// Fazların genel adları ve her faz için önerilen haftalık sıklık.
// Sıklık kuralı: erken fazlarda yüksek sıklık/düşük yoğunluk,
// ilerleyen fazlarda düşen sıklık/artan yoğunluk (toparlanma süresi gerekir).
const FAZ_ADLARI = ['Ağrı Kontrolü', 'Hareket Açıklığı', 'Kuvvet', 'Spora Dönüş'];
const FAZ_SIKLIK_ONERISI = ['Günlük', 'Haftada 5-6 gün', 'Haftada 3-4 gün', 'Haftada 3-5 gün'];

/**
 * Sakatlanma türüne göre faz bazlı egzersiz şablonları.
 * Kaynak: sporcularda sık görülen sakatlanmalar için literatürde
 * öne çıkan egzersizler (araştırma yapılıp derlenmiştir), 4 faza
 * (Ağrı Kontrolü → Hareket Açıklığı → Kuvvet → Spora Dönüş)
 * dağıtılmıştır. Bu bir fizyoterapi reçetesi değildir, genel bir
 * şablondur — "genel" seçeneği hiçbir türe uymayan durumlar için
 * sabit/basit bir yedek olarak kalır.
 */
const SAKATLANMA_TURLERI = {
  hamstring: {
    etiket: 'Hamstring Zorlanması / Tendinopatisi',
    fazEgzersizleri: [
      ['İstirahat ve ağrısız yürüyüş', 'Hafif izometrik hamstring kasılma (3 × 10-15 sn)', 'Ağrısız aralıkta hafif germe'],
      ['Tek Bacak Köprü / Hip Thrust (hafif)', 'Kontrollü Romanian Deadlift — düşük yük (3 × 10)', 'Hafif bisiklet (10-15 dk)'],
      ['Nordic Hamstring Curl (yardımlı)', 'Hip Thrust (artan yük, 3 × 10)', 'Romanian Deadlift (artan yük, 3 × 8-10)'],
      ['Nordic Hamstring Curl (tam)', 'Artan tempoda koşu', 'Spora özgü hızlanma / yön değiştirme']
    ]
  },
  patellar: {
    etiket: 'Patellar Tendinopati (Atlayıcı Dizi)',
    fazEgzersizleri: [
      ['İstirahat ve buz uygulaması', 'İzometrik Leg Extension (30-45 sn tutuş, hafif yük)', 'Ağrısız aralıkta diz hareketi'],
      ['Spanish Squat (kısa süreli tutuş)', 'Hafif Leg Press / Squat — ağır yavaş tempo', 'Bisiklet (düşük direnç)'],
      ['Spanish Squat (artan süre/derinlik)', 'Ağır Yavaş Leg Press / Squat (artan yük)', 'Tek bacak squat varyasyonları'],
      ['Düşük şiddette sıçrama-iniş teknikleri', 'Artan tempoda koşu', 'Spora özgü sıçrama-iniş provaları']
    ]
  },
  ayak_bilegi: {
    etiket: 'Ayak Bileği Burkulması / Instabilite',
    fazEgzersizleri: [
      ['İstirahat, buz ve bandaj', 'Hafif ağırlık aktarma (iki ayak üzerinde)', 'Ağrısız aralıkta bilek hareketi'],
      ['Dirençli İnversiyon-Eversiyon-Dorsifleksiyon (hafif bant)', 'Topuk Yükseltme — iki ayak (Calf Raise)', 'Tek Ayak Denge (sert zemin, gözler açık)'],
      ['Topuk Yükseltme — tek ayak', 'Tek Ayak Denge (instabil yüzey / gözler kapalı)', 'Dirençli bant — artan direnç'],
      ['Çeviklik merdiveni', 'Yön değiştirme tatbikatları', 'Spora özgü sıçrama-iniş / kesme hareketleri']
    ]
  },
  asil: {
    etiket: 'Aşil Tendinopatisi',
    fazEgzersizleri: [
      ['İstirahat ve buz uygulaması', 'İzometrik Topuk Yükseltme (30-45 sn tutuş)', 'Ağrısız aralıkta ayak bileği hareketi'],
      ['Ağır Yavaş Calf Raise — iki ayak (düşük yük)', 'Alfredson Eksantrik Topuk Alçaltma — diz düz (düşük tekrar)', 'Hafif yürüyüş'],
      ['Alfredson Eksantrik Topuk Alçaltma — diz düz ve bükülü (artan tekrar)', 'Ağır Yavaş Calf Raise — tek ayak (artan yük)'],
      ['Artan tempoda koşu', 'Sıçrama tatbikatları', 'Spora özgü hızlanma provaları']
    ]
  },
  omuz: {
    etiket: 'Rotator Manşet / Omuz Stabilitesi',
    fazEgzersizleri: [
      ['İstirahat, ağrısız pozisyonda kol desteği', 'İzometrik External/Internal Rotasyon (düşük şiddet)', 'Ağrısız aralıkta omuz hareketi'],
      ['Yan Yatışta External Rotasyon (hafif direnç)', 'Skapular Y Retraksiyon', 'Serratus egzersizleri (hafif)'],
      ['Yan Yatışta External Rotasyon (artan direnç)', 'Skapular/Serratus egzersizleri (artan yük)', 'Direnç bandıyla fonksiyonel hareketler'],
      ['Spora özgü omuz-üstü hareket provaları (kademeli)', 'Artan yük/hızla fonksiyonel antrenman', 'Dayanıklılık odaklı tekrar setleri']
    ]
  },
  bel: {
    etiket: 'Bel / Lumbopelvik Stabilite',
    fazEgzersizleri: [
      ['İstirahat, ağrısız pozisyon', 'Nefes ve core aktivasyonu (düşük yoğunluk)', 'Ağrısız aralıkta kısa yürüyüş'],
      ['Glute Bridge (hafif)', 'Modified Plank (kısa süreli)', 'Bird-Dog (temel form)'],
      ['Side Plank', 'Bird-Dog (artan süre/zorluk)', 'Glute Bridge (tek bacak / artan yük)'],
      ['Spora özgü core-stabilite hareketleri', 'Artan yük/hızla fonksiyonel antrenman', 'Dinamik stabilite tatbikatları']
    ]
  },
  genel: {
    etiket: 'Diğer / Genel',
    fazEgzersizleri: [
      ['İstirahat ve buz uygulaması (3 × 10 dk)', 'Hafif izometrik kasılma (3 × 10 sn)', 'Ağrısız aralıkta hareket (2 × 10 tekrar)'],
      ['Pasif eklem hareket açıklığı (3 × 15 tekrar)', 'Hafif germe (3 × 20 sn)', 'Dirençsiz bisiklet (10 dk)'],
      ['Direnç bandı egzersizleri (3 × 12 tekrar)', 'Tek bacak denge (3 × 30 sn)', 'Vücut ağırlığıyla squat (3 × 12 tekrar)'],
      ['Çeviklik merdiveni (3 set)', 'Artan tempoda koşu (15 dk)', 'Spora özgü hareket provaları (3 set)']
    ]
  }
};

const FAZ_ILERLEME_ESIK_GUN = 7;     // bir sonraki faz için gereken kayıt sayısı
const FAZ_ILERLEME_AGRI_ESIGI = 3;   // bu değerin altında/eşit ortalama ağrı gerekli

function bugununTarihString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const gg = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${gg}`;
}

function sakatlanmaKaydiniDogrula(turAnahtari, tarih) {
  if (!turAnahtari || !SAKATLANMA_TURLERI[turAnahtari]) {
    return { gecerli: false, hata: 'Lütfen bir sakatlanma türü seçin.' };
  }
  if (!tarih) {
    return { gecerli: false, hata: 'Lütfen bir tarih seçin.' };
  }
  const bugun = new Date();
  bugun.setHours(23, 59, 59, 999);
  if (new Date(tarih) > bugun) {
    return { gecerli: false, hata: 'Gelecek bir tarih için kayıt girilemez.' };
  }
  return { gecerli: true, hata: null };
}

function yeniRehabProgramiOlustur(turAnahtari, ekNot, sakatlanmaTarihi) {
  const tur = SAKATLANMA_TURLERI[turAnahtari] || SAKATLANMA_TURLERI.genel;
  const notTemiz = ekNot ? ekNot.trim() : '';
  const sakatlanmaAdi = notTemiz ? `${tur.etiket} (${notTemiz})` : tur.etiket;

  return {
    id: 'reh_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    sakatlanmaAdi,
    sakatlanmaTarihi,
    aktifFazIndex: 0,
    fazlar: tur.fazEgzersizleri.map((egzersizler, i) => ({
      ad: FAZ_ADLARI[i],
      egzersizler,
      gunlukler: [] // { tarih, tamamlananlar: [bool,...], agriSeviyesi }
    }))
  };
}

function yeniSakatlanmaKaydiEkle(turAnahtari, ekNot, tarih) {
  const data = getData();
  const program = yeniRehabProgramiOlustur(turAnahtari, ekNot, tarih);
  data.rehabProgramlari.push(program);
  saveData(data);
  return program;
}

function fazdeBugununGunluguGetir(faz) {
  const bugun = bugununTarihString();
  return faz.gunlukler.find(g => g.tarih === bugun) || null;
}

/**
 * Son FAZ_ILERLEME_ESIK_GUN kaydın ortalama ağrısı eşiğin
 * altında/eşitse true döner — bir sonraki faz açılabilir demektir.
 */
function fazIlerlemeyeHazirMi(faz) {
  const sonKayitlar = faz.gunlukler.slice(-FAZ_ILERLEME_ESIK_GUN);
  if (sonKayitlar.length < FAZ_ILERLEME_ESIK_GUN) return false;
  const ortalama = sonKayitlar.reduce((a, b) => a + b.agriSeviyesi, 0) / sonKayitlar.length;
  return ortalama <= FAZ_ILERLEME_AGRI_ESIGI;
}

function rehabGununuKaydet(programId, tamamlananlar, agriSeviyesi) {
  if (!Number.isFinite(agriSeviyesi) || agriSeviyesi < 0 || agriSeviyesi > 10) {
    return { basarili: false, hata: 'Ağrı seviyesi 0 ile 10 arasında olmalı.' };
  }

  const data = getData();
  const program = data.rehabProgramlari.find(p => p.id === programId);
  if (!program) return { basarili: false, hata: 'Program bulunamadı.' };
  if (program.aktifFazIndex >= program.fazlar.length) {
    return { basarili: false, hata: 'Bu program zaten tamamlandı.' };
  }

  const faz = program.fazlar[program.aktifFazIndex];
  const bugun = bugununTarihString();
  const mevcutKayit = faz.gunlukler.find(g => g.tarih === bugun);

  if (mevcutKayit) {
    mevcutKayit.tamamlananlar = tamamlananlar;
    mevcutKayit.agriSeviyesi = agriSeviyesi;
  } else {
    faz.gunlukler.push({ tarih: bugun, tamamlananlar, agriSeviyesi });
  }

  let fazIlerledi = false;
  if (fazIlerlemeyeHazirMi(faz) && program.aktifFazIndex < program.fazlar.length - 1) {
    program.aktifFazIndex += 1;
    fazIlerledi = true;
  }

  saveData(data);
  return { basarili: true, fazIlerledi };
}

/**
 * Tek bir fazın bloğunu üretir. Aktif faz etkileşimlidir
 * (egzersiz işaretleme + ağrı girişi + kaydet butonu);
 * tamamlanan ve kilitli fazlar salt-okunur gösterilir —
 * böylece tüm program baştan sona (test/inceleme amacıyla)
 * tek ekranda görülebilir.
 */
function fazBlokuOlustur(program, fazIndex) {
  const faz = program.fazlar[fazIndex];
  const durum = fazIndex < program.aktifFazIndex ? 'done'
    : (fazIndex === program.aktifFazIndex ? 'active' : 'locked');

  const durumEtiketi = { done: 'Tamamlandı', active: 'Aktif', locked: 'Kilitli' }[durum];

  if (durum !== 'active') {
    // Salt-okunur blok (tamamlanmış ya da henüz kilidi açılmamış faz)
    const egzersizlerHtml = faz.egzersizler
      .map(ex => `<li class="rehab-exercise-item rehab-exercise-readonly"><span>${ex}</span></li>`)
      .join('');

    return `
      <div class="phase-block phase-block-${durum}">
        <div class="phase-block-header">
          <span>Faz ${fazIndex + 1}: ${faz.ad}</span>
          <span class="badge badge-${durum}">${durumEtiketi}</span>
        </div>
        <p class="hint" style="margin:-4px 0 0;">Önerilen sıklık: ${FAZ_SIKLIK_ONERISI[fazIndex]}</p>
        <ul class="rehab-exercise-list">${egzersizlerHtml}</ul>
      </div>`;
  }

  // Aktif faz — etkileşimli
  const bugunkuKayit = fazdeBugununGunluguGetir(faz);
  const agriDeger = bugunkuKayit ? bugunkuKayit.agriSeviyesi : 3;

  const egzersizlerHtml = faz.egzersizler.map((ex, i) => {
    const isaretli = bugunkuKayit && bugunkuKayit.tamamlananlar && bugunkuKayit.tamamlananlar[i];
    return `
      <li>
        <label class="rehab-exercise-item">
          <input type="checkbox" class="rehab-ex-checkbox" data-ex-index="${i}" ${isaretli ? 'checked' : ''} />
          <span>${ex}</span>
        </label>
      </li>`;
  }).join('');

  const sonKayitlar = faz.gunlukler.slice(-FAZ_ILERLEME_ESIK_GUN);
  const ilerlemeNotu = sonKayitlar.length === 0
    ? `Bu fazda henüz kayıt yok. Sonraki faz için ${FAZ_ILERLEME_ESIK_GUN} gün üst üste ortalama ağrı ≤ ${FAZ_ILERLEME_AGRI_ESIGI} gerekiyor.`
    : `Bu fazda ${faz.gunlukler.length} günlük kayıt var (son ${sonKayitlar.length} günün ortalama ağrısı: ${(sonKayitlar.reduce((a, b) => a + b.agriSeviyesi, 0) / sonKayitlar.length).toFixed(1)}). Sonraki faz için ${FAZ_ILERLEME_ESIK_GUN} gün üst üste ortalama ≤ ${FAZ_ILERLEME_AGRI_ESIGI} gerekiyor.`;

  return `
    <div class="phase-block phase-block-active">
      <div class="phase-block-header">
        <span>Faz ${fazIndex + 1}: ${faz.ad}</span>
        <span class="badge badge-active">${durumEtiketi}</span>
      </div>
      <p class="hint" style="margin:-4px 0 0;">Önerilen sıklık: ${FAZ_SIKLIK_ONERISI[fazIndex]}</p>
      <ul class="rehab-exercise-list">${egzersizlerHtml}</ul>
      <div class="field">
        <label>Bugünkü Ağrı Seviyesi (0-10)</label>
        <div class="range-row">
          <input type="range" class="rehab-pain-input" min="0" max="10" value="${agriDeger}" />
          <span class="range-value rehab-pain-value">${agriDeger}</span>
        </div>
      </div>
      <button type="button" class="btn btn-primary rehab-save-btn">Bugünü Kaydet</button>
      <p class="hint">${ilerlemeNotu}</p>
    </div>`;
}

function tarihiOkunurYaz(isoTarih) {
  if (!isoTarih) return '';
  const [yyyy, mm, gg] = isoTarih.split('-');
  return `${gg}.${mm}.${yyyy}`;
}

function rehabProgramKartiOlustur(program) {
  const tamamlandiMi = program.aktifFazIndex >= program.fazlar.length;

  const fazTrackHtml = program.fazlar.map((faz, i) => {
    let durum = 'locked';
    if (i < program.aktifFazIndex) durum = 'done';
    else if (i === program.aktifFazIndex && !tamamlandiMi) durum = 'active';
    return `<div class="phase-dot phase-${durum}" title="${faz.ad}"></div>`;
  }).join('');

  const silBtnHtml = `<button type="button" class="rehab-delete-btn" title="Bu kaydı sil" aria-label="Bu kaydı sil">🗑</button>`;
  const baslikHtml = `
    <div class="rehab-program-header">
      <div>
        <strong>${program.sakatlanmaAdi}</strong>
        <div class="hint" style="margin-top:2px;">Başlangıç: ${tarihiOkunurYaz(program.sakatlanmaTarihi)}</div>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        <span class="badge">${tamamlandiMi ? 'Tamamlandı' : `${program.aktifFazIndex + 1}/${program.fazlar.length}`}</span>
        ${silBtnHtml}
        <span class="header-chevron">▾</span>
      </div>
    </div>`;

  if (tamamlandiMi) {
    const tumFazlarHtml = program.fazlar
      .map((faz, i) => `
        <div class="phase-block phase-block-done">
          <div class="phase-block-header">
            <span>Faz ${i + 1}: ${faz.ad}</span>
            <span class="badge badge-done">Tamamlandı</span>
          </div>
          <ul class="rehab-exercise-list">${faz.egzersizler.map(ex => `<li class="rehab-exercise-item rehab-exercise-readonly"><span>${ex}</span></li>`).join('')}</ul>
        </div>`)
      .join('');

    return `
      <div class="card rehab-program-card" data-program-id="${program.id}">
        ${baslikHtml}
        <div class="rehab-program-body">
          <div class="rehab-phase-track">${fazTrackHtml}</div>
          <p class="placeholder-text">Tüm rehabilitasyon fazları tamamlandı.</p>
          ${tumFazlarHtml}
        </div>
      </div>`;
  }

  const fazBloklariHtml = program.fazlar
    .map((faz, i) => fazBlokuOlustur(program, i))
    .join('');

  return `
    <div class="card rehab-program-card" data-program-id="${program.id}">
      ${baslikHtml}
      <div class="rehab-program-body">
        <div class="rehab-phase-track">${fazTrackHtml}</div>
        ${fazBloklariHtml}
      </div>
    </div>`;
}

function rehabIcerigiRenderla() {
  const data = getData();
  const liste = document.getElementById('rehab-list');

  if (data.rehabProgramlari.length === 0) {
    liste.innerHTML = '<div class="card"><p class="placeholder-text">Henüz kayıtlı bir sakatlanma/rehab programı yok. Aşağıdaki butonla ekleyebilirsin.</p></div>';
    return;
  }

  liste.innerHTML = data.rehabProgramlari.map(rehabProgramKartiOlustur).join('');
}

function rehabListesiniBaglat() {
  const liste = document.getElementById('rehab-list');

  // Ağrı kaydırıcısının yanındaki sayı anlık güncellensin
  liste.addEventListener('input', (e) => {
    if (e.target.classList.contains('rehab-pain-input')) {
      const kart = e.target.closest('.rehab-program-card');
      kart.querySelector('.rehab-pain-value').textContent = e.target.value;
    }
  });

  liste.addEventListener('click', (e) => {
    // Silme butonu hariç, başlığın herhangi bir yerine tıklamak
    // kartı açar/kapatır — tüm fazları ekranda tutmak yerine
    // sadece açık olan kart genişler, göz yormaz.
    const baslik = e.target.closest('.rehab-program-header');
    if (baslik && !e.target.closest('.rehab-delete-btn')) {
      baslik.closest('.rehab-program-card').classList.toggle('expanded');
      return;
    }

    if (e.target.classList.contains('rehab-delete-btn')) {
      const kart = e.target.closest('.rehab-program-card');
      const programId = kart.dataset.programId;
      if (confirm('Bu sakatlanma kaydını ve tüm rehab geçmişini silmek istediğine emin misin? Bu işlem geri alınamaz.')) {
        const data = getData();
        data.rehabProgramlari = data.rehabProgramlari.filter(p => p.id !== programId);
        saveData(data);
        rehabIcerigiRenderla();
        anaPaneliRenderla();
        toastGoster('Kayıt silindi.');
      }
      return;
    }

    if (!e.target.classList.contains('rehab-save-btn')) return;

    const kart = e.target.closest('.rehab-program-card');
    const programId = kart.dataset.programId;
    const tamamlananlar = [...kart.querySelectorAll('.rehab-ex-checkbox')].map(cb => cb.checked);
    const agriSeviyesi = Number(kart.querySelector('.rehab-pain-input').value);

    const sonuc = rehabGununuKaydet(programId, tamamlananlar, agriSeviyesi);
    if (!sonuc.basarili) {
      toastGoster(sonuc.hata, 'hata');
      return;
    }

    rehabIcerigiRenderla();
    anaPaneliRenderla();
    toastGoster('Bugünkü kayıt kaydedildi.', 'basari');

    if (sonuc.fazIlerledi) {
      setTimeout(() => toastGoster('Tebrikler, bir sonraki faza geçtin! 🎉', 'basari'), 400);
    }
  });
}

function rehabFormunuBaglat() {
  const yeniBtn = document.getElementById('rehab-yeni-btn');
  const form = document.getElementById('rehab-form');
  const iptalBtn = document.getElementById('rehab-form-iptal');
  const errorBox = document.getElementById('rehab-form-error');
  const tarihInput = document.getElementById('rehab-input-tarih');

  tarihInput.valueAsDate = new Date();

  function formuKapat() {
    form.hidden = true;
    yeniBtn.hidden = false;
    form.reset();
    tarihInput.valueAsDate = new Date();
    errorBox.hidden = true;
  }

  yeniBtn.addEventListener('click', () => {
    form.hidden = false;
    yeniBtn.hidden = true;
  });

  iptalBtn.addEventListener('click', formuKapat);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.hidden = true;

    const turAnahtari = document.getElementById('rehab-input-tur').value;
    const ekNot = document.getElementById('rehab-input-not').value;
    const tarih = tarihInput.value;

    const dogrulama = sakatlanmaKaydiniDogrula(turAnahtari, tarih);
    if (!dogrulama.gecerli) {
      errorBox.textContent = dogrulama.hata;
      errorBox.hidden = false;
      return;
    }

    const yeniProgram = yeniSakatlanmaKaydiEkle(turAnahtari, ekNot, tarih);
    formuKapat();

    rehabIcerigiRenderla();
    anaPaneliRenderla();

    // Yeni eklenen kayıt, diğerlerinin aksine açık gelsin —
    // kullanıcı az önce oluşturduğu programı hemen görsün.
    const yeniKart = document.querySelector(`.rehab-program-card[data-program-id="${yeniProgram.id}"]`);
    if (yeniKart) yeniKart.classList.add('expanded');
  });
}

/* ----------------------------------------------------------
   ANA PANEL
   ---------------------------------------------------------- */

function anaPaneliRenderla() {
  const data = getData();

  const yediGunOnce = new Date();
  yediGunOnce.setDate(yediGunOnce.getDate() - 7);
  const buHaftaSayisi = data.antrenmanYukleri.filter(k => new Date(k.tarih) >= yediGunOnce).length;

  const aktifRehabSayisi = data.rehabProgramlari.filter(p => p.aktifFazIndex < p.fazlar.length).length;

  document.getElementById('stat-week-count').textContent = buHaftaSayisi;
  document.getElementById('stat-rehab-count').textContent = aktifRehabSayisi;

  const oran = acwrHesapla(data.antrenmanYukleri);
  const durum = acwrDurumuDegerlendir(oran);

  const riskCard = document.getElementById('risk-card');
  riskCard.classList.remove('risk-guvenli', 'risk-dikkat', 'risk-yuksek', 'risk-yetersiz');
  riskCard.classList.add(durum.sinif);

  document.getElementById('risk-status').textContent = durum.etiket;
  document.getElementById('risk-detail').textContent = durum.aciklama;

  yukGrafiginiCiz(data.antrenmanYukleri);
}

/* ----------------------------------------------------------
   NABIZ BÖLGESİ HESAPLAYICI (Karvonen Formülü)
   Maks. Nabız = 220 − yaş
   Nabız Rezervi (HRR) = Maks. Nabız − Dinlenik Nabız
   Hedef Nabız = (HRR × yüzde) + Dinlenik Nabız
   Bu modül SADECE burada kullanılır — ACWR/risk skoruna
   hiçbir etkisi yoktur, kasıtlı olarak ayrı tutulmuştur.
   ---------------------------------------------------------- */

const NABIZ_BOLGELERI_SABLONU = [
  { ad: 'Bölge 1 — Toparlanma', altYuzde: 0.50, ustYuzde: 0.60, aciklama: 'Aktif dinlenme, ısınma/soğuma' },
  { ad: 'Bölge 2 — Hafif (Yağ Yakım)', altYuzde: 0.60, ustYuzde: 0.70, aciklama: 'Uzun süreli, kolay tempo dayanıklılık' },
  { ad: 'Bölge 3 — Orta (Aerobik)', altYuzde: 0.70, ustYuzde: 0.80, aciklama: 'Aerobik kapasite gelişimi' },
  { ad: 'Bölge 4 — Zor (Anaerobik Eşik)', altYuzde: 0.80, ustYuzde: 0.90, aciklama: 'Laktat eşiği antrenmanı' },
  { ad: 'Bölge 5 — Maksimum', altYuzde: 0.90, ustYuzde: 1.00, aciklama: 'Kısa süreli, yüksek şiddetli interval' }
];

function profilGirisiniDogrula(yas, nabiz) {
  const yasSayi = Number(yas);
  const nabizSayi = Number(nabiz);
  if (!yas || !Number.isFinite(yasSayi) || yasSayi < 10 || yasSayi > 100) {
    return { gecerli: false, hata: 'Yaş 10 ile 100 arasında olmalı.' };
  }
  if (!nabiz || !Number.isFinite(nabizSayi) || nabizSayi < 30 || nabizSayi > 120) {
    return { gecerli: false, hata: 'Dinlenik nabız 30 ile 120 arasında olmalı.' };
  }
  if (nabizSayi >= 220 - yasSayi) {
    return { gecerli: false, hata: 'Dinlenik nabız, tahmini maksimum nabızdan küçük olmalı — değerleri kontrol edin.' };
  }
  return { gecerli: true, hata: null };
}

function nabizBolgeleriniHesapla(yas, dinlenikNabiz) {
  const maksNabiz = 220 - yas;
  const nabizRezervi = maksNabiz - dinlenikNabiz;

  return NABIZ_BOLGELERI_SABLONU.map(bolge => ({
    ad: bolge.ad,
    aciklama: bolge.aciklama,
    alt: Math.round(nabizRezervi * bolge.altYuzde + dinlenikNabiz),
    ust: Math.round(nabizRezervi * bolge.ustYuzde + dinlenikNabiz)
  }));
}

function nabizIcerigiRenderla() {
  const data = getData();
  const sonucDiv = document.getElementById('nabiz-sonuc');
  const { yas, dinlenikNabiz } = data.profil;

  if (yas == null || dinlenikNabiz == null) {
    sonucDiv.innerHTML = '<div class="card"><p class="placeholder-text">Bölgeleri hesaplamak için yukarıya yaşını ve dinlenik nabzını gir.</p></div>';
    return;
  }

  const bolgeler = nabizBolgeleriniHesapla(yas, dinlenikNabiz);
  const satirlarHtml = bolgeler.map((b, i) => `
    <li class="nabiz-zone-row">
      <div class="nabiz-zone-bar nabiz-zone-bar-${i + 1}"></div>
      <div class="nabiz-zone-text">
        <div class="nabiz-zone-ad">${b.ad}</div>
        <div class="hint">${b.aciklama}</div>
      </div>
      <strong class="nabiz-zone-deger">${b.alt}-${b.ust}</strong>
    </li>
  `).join('');

  sonucDiv.innerHTML = `
    <div class="card">
      <div class="card-title">Tahmini Maksimum Nabız: ${220 - yas} bpm</div>
      <ul class="nabiz-zone-list">${satirlarHtml}</ul>
    </div>`;
}

function profilFormunuBaglat() {
  const form = document.getElementById('profil-form');
  const yasInput = document.getElementById('profil-input-yas');
  const nabizInput = document.getElementById('profil-input-nabiz');
  const errorBox = document.getElementById('profil-form-error');

  const data = getData();
  if (data.profil.yas != null) yasInput.value = data.profil.yas;
  if (data.profil.dinlenikNabiz != null) nabizInput.value = data.profil.dinlenikNabiz;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.hidden = true;

    const dogrulama = profilGirisiniDogrula(yasInput.value, nabizInput.value);
    if (!dogrulama.gecerli) {
      errorBox.textContent = dogrulama.hata;
      errorBox.hidden = false;
      return;
    }

    const guncelData = getData();
    guncelData.profil.yas = Number(yasInput.value);
    guncelData.profil.dinlenikNabiz = Number(nabizInput.value);
    saveData(guncelData);

    nabizIcerigiRenderla();
    toastGoster('Nabız bölgeleri güncellendi.', 'basari');
  });
}

/* ----------------------------------------------------------
   KOYU / AÇIK MOD
   Tercih yalnızca bu tarayıcıda (localStorage) hatırlanır.
   ---------------------------------------------------------- */

const TEMA_TERCIHI_ANAHTARI = 'temaTercihi';

function temayiUygula(koyuMu, buton) {
  if (koyuMu) {
    document.documentElement.setAttribute('data-theme', 'dark');
    buton.textContent = '☀️';
  } else {
    document.documentElement.removeAttribute('data-theme');
    buton.textContent = '🌙';
  }
}

function temaDegistiriciyiBaglat() {
  const buton = document.getElementById('theme-toggle');
  const kayitliTercih = localStorage.getItem(TEMA_TERCIHI_ANAHTARI);
  temayiUygula(kayitliTercih === 'dark', buton);

  buton.addEventListener('click', () => {
    const suankiTercih = document.documentElement.getAttribute('data-theme') === 'dark';
    const yeniTercih = !suankiTercih;
    temayiUygula(yeniTercih, buton);
    localStorage.setItem(TEMA_TERCIHI_ANAHTARI, yeniTercih ? 'dark' : 'light');
  });
}

/* ----------------------------------------------------------
   BAŞLANGIÇ
   ---------------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  temaDegistiriciyiBaglat();
  gizlilikBannerKontrolEt();
  document.getElementById('privacy-ok-btn').addEventListener('click', gizlilikBannerKapat);

  navigasyonuBaglat();
  antrenmanFormunuBaglat();
  antrenmanListesiniBaglat();
  antrenmanListesiniRenderla();
  rehabFormunuBaglat();
  rehabListesiniBaglat();
  rehabIcerigiRenderla();
  profilFormunuBaglat();
  nabizIcerigiRenderla();
  anaPaneliRenderla();
});
