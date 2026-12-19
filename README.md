# Gymprogress

Kendi vücut geliştirme sürecimi takip etmek için telefona kurulabilen bir web uygulaması (PWA).
Antrenmanları programa göre kaydeder, vücut ölçülerini tutar ve güç gelişimini grafikle gösterir.
Tüm veriler yalnızca cihazda, tarayıcının deposunda (IndexedDB) durur; sunucu ya da hesap yok.

## Program

Uygulama, Jeff Nippard'ın *The Bodybuilding Transformation System (Intermediate-Advanced)* programıyla gelir:
12 hafta, iki blok (Foundation: 1-5. hafta, Ramping: 6-12. hafta). Program PDF'ten birebir aktarıldı
(`src/data/bts.json`) ve iki düzende sunuluyor:

- **6 gün (Push/Pull/Legs ×2), varsayılan:** Programın Upper günü Push ve Pull olarak ikiye bölündü
  (itme hareketleri ve yan omuz Push'a, sırt ve biseps Pull'a). Lower günü Legs (Strength) oldu. Haftalık
  set sayısı özgün programla aynı; yalnızca güç günleri daha kısa.
- **5 gün (özgün düzen):** Upper, Lower, Pull, Push, Legs.

Program sekmesinden ikisi arasında geçiş yapılabilir.

### Salona göre uyarlama

Hareketler salondaki ekipmana göre uyarlandı (`src/data/gym.ts`). Salonda yapılamayan bir hareketin yerine
programın kendi alternatifi, o da yoksa en yakın hareket konuldu; uygulamada hareketin altında
"Programda: …" diye asıl hareket görünür. Alternatif listelerinden de salonda yapılamayanlar çıkarıldı.

| Programda | Yerine | Neden |
| --- | --- | --- |
| Standing Calf Raise | Smith Machine Calf Raise | Ayakta calf makinesi yok |
| Seated Leg Curl | Lying Leg Curl | Oturarak leg curl yok |
| Chest-Supported Machine Row, Chest-Supported T-Bar Row | Incline Chest-Supported DB Row | Göğüs destekli row makinesi ve T-bar yok |
| Machine Shrug | Cable Paused Shrug-In | Shrug makinesi yok |
| Machine Preacher Curl | Single-Arm DB Preacher Curl (Incline Bench) | Preacher sehpası yok |
| Machine Chest Press | Smith Machine Bench Press | Göğüs press makinesi yok |
| Machine Hip Adduction / Abduction | Cable Hip Adduction / Abduction | Adduction ve abduction makinesi yok |
| Machine Crunch | Cable Crunch | Crunch makinesi yok |
| EZ-Bar Skull Crusher | DB Skull Crusher | Listede EZ bar yok |
| Ab Wheel Rollout | Barbell Rollout | Ab wheel yok |
| Hack Squat | Smith Machine Squat | Hack squat yok |

Isınma setlerinde programın ısınma protokolü uygulanır: kg kutusunda, ilk çalışma setinin ağırlığına göre
hesaplanmış ısınma ağırlığı (ör. %50, %70) ipucu olarak çıkar.

## Neler var

- **Antrenman:** Programdaki sıradaki günü önerir (ya da istediğin hafta/günü seçersin). Her egzersiz için
  hedef set, tekrar, RPE, dinlenme süresi, son set tekniği ve notlar görünür. Set başına kg, tekrar ve RPE
  girilir; geçen seferki değerler hem yazılı hem de kutuların içinde ipucu olarak çıkar. Boş bir seti
  işaretleyince geçen seferki değerle dolar. Set bitince dinlenme sayacı başlar. Alternatif egzersize
  tek dokunuşla geçilir. Antrenman sürerken her değişiklik anında kaydedilir.
- **Geçmiş:** Biten antrenmanlar, setleri ve toplam hacimle.
- **İlerleme:** Egzersiz başına tahmini 1 tekrar max (Epley), en ağır set ve hacim grafiği; vücut ağırlığı grafiği.
- **Vücut:** Kilo, yağ oranı, bel, göğüs, kol ve bacak ölçüleri; her biri için grafik. Boy girilirse
  yağsız kütle ve FFMI grafiği de çıkar.
- **Program:** Etkin programı seçme, haftaları ve günleri inceleme, başka bir programı JSON olarak içe aktarma.
  Ayrıca tüm verinin yedeğini indirme ve geri yükleme.
- Çevrimdışı çalışır, ana ekrana eklenebilir.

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
| `rest` | hayır | Dinlenme. `"2-3 min"` ya da `"90 sn"`; sayaç alt sınırla başlar. |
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
- Arayüz Türkçe; egzersiz adları ve programın notları programdaki gibi İngilizce.
- Kablo makinesinde düz bar, halat, tek kollu tutacak ve ayak bileği bandı olduğu varsayıldı.
- Cihazlar arası eşitleme yok; veri taşımak için yedek dosyası kullanılır.
