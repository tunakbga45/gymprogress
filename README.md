# Gymprogress

Vücut geliştirme sürecini takip etmek için telefona kurulabilen bir web uygulaması (PWA).
Antrenmanları programa göre kaydeder, vücut ölçülerini tutar ve güç gelişimini grafikle gösterir.
Tüm veriler yalnızca cihazda, tarayıcının deposunda (IndexedDB) durur; sunucu ya da hesap yok.

## Neler var

- **Antrenman:** Programdaki sıradaki günü önerir (ya da istediğin hafta/günü seçersin). Her egzersiz için
  hedef set, tekrar, RPE, dinlenme süresi, son set tekniği ve notlar görünür. Set başına kg, tekrar ve RPE
  girilir; geçen seferki değerler hem yazılı hem de kutuların içinde ipucu olarak çıkar. Boş bir seti
  işaretleyince geçen seferki değerle dolar. Set bitince dinlenme sayacı başlar. Alternatif egzersize
  tek dokunuşla geçilir. Antrenman sürerken her değişiklik anında kaydedilir.
- **Geçmiş:** Biten antrenmanlar, setleri ve toplam hacimle.
- **İlerleme:** Egzersiz başına tahmini 1 tekrar max (Epley), en ağır set ve hacim grafiği; vücut ağırlığı grafiği.
- **Vücut:** Kilo, yağ oranı, bel, göğüs, kol ve bacak ölçüleri; her biri için grafik.
- **Program:** Programları JSON olarak içe aktarma, etkin programı seçme, haftaları ve günleri inceleme.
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

Depoda Netlify ayarları (`netlify.toml`) hazır: depo Netlify'a bağlanınca her `main` güncellemesinde
uygulama kendiliğinden yeniden yayınlanır.

Uygulama bir alt klasörde yayınlanacaksa (ör. `https://kullanici.github.io/gymprogress/`)
derlerken `BASE_PATH=/gymprogress/ npm run build` kullan.

## Program JSON biçimi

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

Telif hakkı olan programların içeriği bu depoya konmaz; JSON dosyası cihazda tutulup uygulamaya oradan aktarılır.

## Teknik

- Vite + React + TypeScript
- Dexie (IndexedDB) ile yerel veri; şema `src/db.ts`, veri modeli `src/types.ts`
- vite-plugin-pwa ile service worker ve manifest
- Testler Vitest ile, IndexedDB için fake-indexeddb

## Varsayımlar (ilk sürüm)

- Ağırlık birimi kg, ölçüler cm.
- Arayüz Türkçe, egzersiz adları programda nasıl yazıldıysa öyle.
- Cihazlar arası eşitleme yok; veri taşımak için yedek dosyası kullanılır.
