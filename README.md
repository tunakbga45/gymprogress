# Gymprogress

Kendi vücut geliştirme sürecimi takip etmek için telefona kurulabilen bir web uygulaması (PWA).
Antrenmanları programa göre kaydeder, vücut ölçülerini tutar ve güç gelişimini grafikle gösterir.
Tüm veriler yalnızca cihazda, tarayıcının deposunda (IndexedDB) durur; sunucu ya da hesap yok.

## Program

Uygulama, Jeff Nippard'ın *The Bodybuilding Transformation System (Intermediate-Advanced)* programıyla gelir:
12 hafta, iki blok (Foundation: 1-5. hafta, Ramping: 6-12. hafta), haftada 5 gün: Upper (Strength),
Lower (Strength), Pull, Push ve Legs (Hypertrophy). Program PDF'ten birebir aktarıldı (`src/data/bts.json`)
ve özgün gün düzeniyle kullanılıyor.

### Salona göre uyarlama

Hareketler salondaki ekipmana göre uyarlandı (`src/data/gym.ts`). Salonda yapılamayan bir hareketin yerine
programın kendi alternatifi, o da yoksa en yakın hareket konuldu; uygulamada hareketin altında
"Programda: …" diye asıl hareket görünür. Alternatif listelerinden de salonda yapılamayanlar çıkarıldı.

| Programda | Yerine | Neden |
| --- | --- | --- |
| Standing Calf Raise | Smith Machine Calf Raise | Ayakta calf makinesi yok (basamakla yapılır) |
| Seated Leg Curl | Lying Leg Curl | Oturarak leg curl yok |
| Chest-Supported Machine Row, Chest-Supported T-Bar Row | Incline Chest-Supported DB Row | Göğüs destekli row makinesi ve T-bar yok |
| Machine Shrug | Cable Paused Shrug-In | Shrug makinesi yok |
| Machine Preacher Curl | Single-Arm DB Preacher Curl (Incline Bench) | Preacher sehpası yok |
| Machine Chest Press | Smith Machine Bench Press | Göğüs press makinesi yok |
| Machine Hip Adduction / Abduction | Cable Hip Adduction / Abduction | Adduction ve abduction makinesi yok |
| Machine Crunch | Cable Crunch | Crunch makinesi yok |
| Ab Wheel Rollout | Barbell Rollout | Ab wheel yok |
| Hack Squat | Smith Machine Squat | Hack squat yok |

Salonda EZ bar, calf için basamak, kablo aparatları (düz bar, ortası dönen bar, V-bar, halat) ve barfiks/dips
için ağırlık kemeri de var; EZ bar'lı hareketler programdaki gibi kalır. Barfiks ve dipste kg kutusuna kemere
takılan ek ağırlık yazılır (ağırlıksızsa 0).

Programdaki hareket notları Türkçeye çevrildi (`src/data/notesTr.ts`); `bts.json` PDF'in aslı olarak İngilizce kalır.

Isınma setlerinde programın ısınma protokolü uygulanır: kg kutusunda, ilk çalışma setinin ağırlığına göre
hesaplanmış ısınma ağırlığı (ör. %50, %70) ipucu olarak çıkar.

## Neler var

- **Antrenman (açılış sayfası):** Bugünkü antrenman (programdaki sıradaki gün, ya da istediğin hafta/gün),
  her hareketin yanında ağırlık artırma notuyla. Altında vücut ağırlığı grafiği (son 4 haftadaki değişimle),
  bugünkü hareketlerin güç gelişimi ve haftalık özet (antrenman, set, hacim; son 8 haftanın set sayısı).
  **Koça sor** düğmesi o günün antrenmanı için Claude'dan kısa bir plan ister (hareket başına hedef ağırlık ×
  tekrar). Plan sayfanın başında ve antrenman sırasında katlanmış olarak görünür, Koç sekmesinde sohbet
  olarak devam edilebilir. API anahtarı yoksa düğme Koç kurulumuna götürür.
- **Antrenman ekranı:** Her egzersiz için hedef set, tekrar, RPE, dinlenme süresi, son set tekniği ve notlar
  görünür. Set başına kg, tekrar ve RPE girilir; geçen seferki değerler hem yazılı hem de kutuların içinde
  ipucu olarak çıkar. Boş bir seti işaretleyince ipucundaki değerle dolar. Set bitince dinlenme sayacı başlar: aralığın üst ucuna kadar sayar (ör. 1-2 dk → 2:00), alt uçta "Hazırsan başla" der ve bip sesi çalar, bitişte üç bip çalar. Sayaç sürerken ekran açık kalır.
  Alternatif egzersize tek dokunuşla geçilir. Antrenman sürerken her değişiklik anında kaydedilir.
- **Ağırlık artırma önerisi:** Geçen sefer en ağır ağırlıktaki tüm setlerde tekrar aralığının üstüne, hedef
  RPE'yi aşmadan ulaştıysan ağırlığı artır der (plakalı hareketlerde +2,5 kg; 10 kg altı dambıl ve kablolarda
  +1 kg; ağırlıksız barfikste kemerle +2,5 kg). En iyi set bile aralığın altında kaldıysa azalt, arada
  kaldıysa aynı ağırlıkla tekrarı artır der. Artırma önerisinde kg ipucu yeni ağırlığı gösterir.
- **Grafikler:** Parmakla dokununca ya da kaydırınca o günün tarihi ve değeri görünür.
- **Geçmiş:** Biten antrenmanlar, setleri ve toplam hacimle.
- **İlerleme:** Egzersiz başına tahmini 1 tekrar max (Epley), en ağır set, hacim ve en çok tekrar grafiği;
  vücut ağırlığı grafiği. Tablodaki bir tarihe dokununca o gün iki grafikte de işaretlenir ve o günkü kilo
  (o gün tartı yoksa en yakın tartı, tarihiyle) yazar.
- **Vücut:** Kilo, yağ oranı, bel, göğüs, kol ve bacak ölçüleri; her biri için grafik. Yağsız kütle
  grafiği; boy girilince güncel FFMI değeri boy kutusunun yanında, FFMI grafiği de listede çıkar.
- **Hazırlık bloğunu kısaltma:** Program sekmesinde, sıradaki antrenman hazırlık bloğundayken (1-5. hafta)
  "6. haftaya atla" ile kalan hazırlık haftaları atlanır ve sıra 6. haftanın ilk gününden devam eder. Geçmiş
  kayıtlar silinmez; 6. haftanın ilk antrenmanı bitene kadar geri alınabilir.
- **Program:** Etkin programı seçme, haftaları ve günleri inceleme, başka bir programı JSON olarak içe aktarma.
  Ayrıca tüm verinin yedeğini indirme ve geri yükleme.
- **Beslenme:** Öğün fotoğrafı (ve/veya kısa açıklama) Claude'a gider, Claude yiyecekleri, miktarları, kaloriyi
  ve makroları (protein, karbonhidrat, yağ) tahmin eder; sonuç kaydetmeden önce düzeltilebilir. Elle giriş de
  var. Günlük toplam hedefle karşılaştırılır (başlangıç hedefi 3.400 kcal, protein 130 g, karbonhidrat 520 g,
  yağ 90 g; ayarlardan değişir). Kilo kuralı: öğün kaydı ve tartılarla 2 hafta boyunca haftada +0,25 kg'dan az
  alındıysa günlük kaloriyi 250 artırmayı önerir (tek dokunuşla). Kreatin başlangıç günü girilince kilo
  grafiklerinde işaretlenir ve kilo kuralı su tutma yüzünden ilk 2 hafta bekler.
- **Koç:** Claude'la (Claude Haiku 5.5) sohbet. Claude son antrenmanları, hareket geçmişini, vücut ölçülerini,
  beslenme kayıtlarını, programdaki sıradaki günü, uygulamanın ağırlık önerilerini ve salondaki aletleri
  görerek cevap verir.
  Hazır sorular, önceki sohbetler, cevap başına tahmini maliyet ve Claude'a giden veri özetini görme var.
- Çevrimdışı çalışır, ana ekrana eklenebilir.

## Claude (Koç ve Beslenme)

Uygulamanın sunucusu olmadığı için istekler telefondan doğrudan Claude API'sine gider ve kullanıcının
**kendi API anahtarıyla** yapılır. Anahtar Claude Console'da (`platform.claude.com`) oluşturulur, Koç
sekmesinde bir kez girilir ve yalnızca o cihazın tarayıcı deposunda (`localStorage`) tutulur: koda, yedek
dosyasına ve GitHub'a girmez. Kullanım ücreti Anthropic'e ayrıca ödenir; Console'da aylık harcama sınırı
koymak iyi olur.

- Ortak katman `src/lib/claude.ts`: akışlı istek, JSON şemalı tek seferlik istek (structured outputs), maliyet
  hesabı ve Türkçe hata mesajları. Anahtarın saklanması `src/lib/apiKey.ts`'te; açılış ekranı Claude
  kütüphanesini yüklemeden anahtar var mı diye bakabilsin diye ayrı.
- Yemek tahmini `src/lib/food.ts`: fotoğraf tarayıcıda uzun kenarı 1568 piksele küçültülür
  (`src/lib/image.ts`), cevap JSON şemasıyla gelir. Fotoğraf başına yaklaşık 0,1 cent. Kayıtta yalnızca
  küçük bir önizleme saklanır. Hesaplar ve kilo kuralı `src/lib/nutrition.ts`'te.
- Koça giden veri özeti `src/lib/coachContext.ts`, talimatlar `src/lib/coach.ts`. Özet sohbetin başında ve
  kayıtlar değiştiğinde mesaja eklenir; talimatlar sohbet boyunca değişmez. Sohbetler IndexedDB'de
  (`chats` tablosu) tutulur ve Claude'un cevapları (düşünme blokları dahil) değiştirilmeden geri gönderilir.
- Model Claude Haiku 5.5 (`claude-haiku-5-5`): ucuz olduğu için seçildi, bir soru genelde bir centin altında
  tutar. Modeli değiştirmek için `src/lib/claude.ts`'teki `MODEL` ve fiyat tablosu güncellenir.
- İstekler önbellek (prompt caching) kullanır; aynı sohbette art arda sorulan sorular daha ucuzdur.

## Çalıştırma

```bash
npm install
npm run dev      # geliştirme sunucusu
npm test         # birim testleri
npm run build    # üretim derlemesi, dist/ klasörüne
npm run preview  # derlenmiş hâli yerelde açar
```

**GitHub Pages:** `.github/workflows/pages.yml`, `main`'e her gönderimde uygulamayı derleyip
`https://<kullanıcı>.github.io/gymprogress/` adresinde yayınlar. Ücretsiz planda Pages yalnızca herkese açık
depolarda çalışır; depo gizliyken bu iş atlanır. Bir kez Settings > Pages > Source: "GitHub Actions" seçilmeli.

Depoda Netlify ayarları (`netlify.toml`) da hazır: depo Netlify'a bağlanınca her `main` güncellemesinde
uygulama kendiliğinden yeniden yayınlanır.

Uygulama bir alt klasörde yayınlanacaksa (ör. `https://kullanici.github.io/gymprogress/`)
derlerken `BASE_PATH=/gymprogress/ npm run build` kullan.

## Başka program ekleme (JSON biçimi)

Program; haftalardan, haftalar günlerden, günler egzersizlerden oluşur. Her hafta farklı set/RPE/teknik
taşıyabildiği için bloklar halinde ilerleyen programlar (ör. 12 haftalık, haftada 5 gün) birebir girilebilir.
`id` alanları isteğe bağlıdır, uygulama kendisi üretir.

```json
{
  "name": "Programımın adı",
  "description": "İsteğe bağlı açıklama",
  "weeks": [
    {
      "number": 1,
      "block": "Foundation Block",
      "days": [
        {
          "name": "Upper (Strength Focus)",
          "exercises": [
            {
              "name": "Incline Barbell Press",
              "technique": "N/A",
              "warmupSets": "2-3",
              "workingSets": 2,
              "reps": "6-8",
              "earlyRpe": "~6-7",
              "lastRpe": "~7-8",
              "rest": "3-5 min",
              "substitutions": ["Incline DB Press", "Incline Machine Press"],
              "notes": "Her tekrarın altında 1 sn bekle"
            }
          ]
        }
      ]
    }
  ]
}
```

| Alan | Zorunlu | Açıklama |
| --- | --- | --- |
| `name` | evet | Egzersiz adı. İlerleme grafikleri bu ada göre birleşir (büyük/küçük harf fark etmez). |
| `workingSets` | evet | Çalışma seti sayısı. |
| `reps` | evet | Hedef tekrar, ör. `"6-8"`. |
| `warmupSets` | hayır | Isınma seti sayısı; aralıksa alt sınır kadar ısınma satırı açılır. |
| `earlyRpe`, `lastRpe` | hayır | İlk setler ve son set için hedef RPE. |
| `technique` | hayır | Son set tekniği. `"N/A"` boş sayılır. |
| `rest` | hayır | Dinlenme. `"2-3 min"` ya da `"90 sn"`; sayaç üst uca kadar sayar, alt uçta "Hazırsan başla" der. |
| `substitutions` | hayır | Alternatif egzersizler. |
| `notes` | hayır | Egzersiz notu. |

## Teknik

- Vite + React + TypeScript
- Dexie (IndexedDB) ile yerel veri; şema `src/db.ts`, veri modeli `src/types.ts`
- vite-plugin-pwa ile service worker ve manifest
- Testler Vitest ile, IndexedDB için fake-indexeddb

## Varsayımlar

- Uygulama tek kişilik; hesap, çoklu kullanıcı ya da genel ayar yok.
- Ağırlık birimi kg, ölçüler cm.
- Arayüz ve hareket notları Türkçe; egzersiz adları programdaki gibi İngilizce.
- Kablo makinesinde tek kollu tutacak ve ayak bileği bandı olduğu varsayıldı.
- Cihazlar arası eşitleme yok; veri taşımak için yedek dosyası kullanılır (öğünler dahil; koç sohbetleri ve
  API anahtarı yedeğe girmez).
