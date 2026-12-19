import type { Meal, MealItem } from '../types'

// Deneme verisi için öğünler: her gün 3-5 öğün, tipik Türk yemekleri.
// Günlük ortalama hedefin (3.400 kcal) biraz altında kalır; kilo da yavaş
// arttığı için Beslenme sekmesinde kilo kuralının önerisi görünür.

type Item = [name: string, amount: string, kcal: number, protein: number, carbs: number, fat: number]

interface Template {
  name: string
  items: Item[]
}

const BREAKFAST: Template[] = [
  {
    name: 'Yumurtalı kahvaltı',
    items: [
      ['Haşlanmış yumurta', '3 adet', 210, 18, 2, 15],
      ['Beyaz peynir', '60 g', 160, 10, 1, 13],
      ['Tam buğday ekmeği', '2 dilim', 160, 7, 30, 2],
      ['Domates, salatalık', '1 tabak', 30, 1, 6, 0],
      ['Bal', '1 yemek kaşığı', 64, 0, 17, 0],
    ],
  },
  {
    name: 'Yulaf, süt ve muz',
    items: [
      ['Yulaf ezmesi', '100 g', 380, 13, 66, 7],
      ['Süt', '300 ml', 190, 10, 14, 10],
      ['Muz', '1 adet', 105, 1, 27, 0],
      ['Fıstık ezmesi', '2 yemek kaşığı', 190, 8, 6, 16],
    ],
  },
  {
    name: 'Menemen ve ekmek',
    items: [
      ['Menemen', '3 yumurtalı', 330, 20, 10, 24],
      ['Ekmek', '2 dilim', 160, 6, 31, 2],
      ['Çay', '2 bardak, şekerli', 40, 0, 10, 0],
    ],
  },
]

const LUNCH: Template[] = [
  {
    name: 'Tavuklu pilav ve ayran',
    items: [
      ['Pirinç pilavı', '1 tabak (~250 g)', 400, 7, 80, 6],
      ['Izgara tavuk göğsü', '200 g', 330, 62, 0, 7],
      ['Ayran', '1 bardak', 110, 5, 7, 6],
      ['Çoban salata', '1 kase', 60, 1, 6, 4],
    ],
  },
  {
    name: 'Kuru fasulye, pilav',
    items: [
      ['Kuru fasulye', '1 kase', 280, 15, 40, 7],
      ['Pirinç pilavı', '1 tabak (~250 g)', 400, 7, 80, 6],
      ['Ayran', '1 bardak', 110, 5, 7, 6],
    ],
  },
  {
    name: 'Tavuk döner dürüm',
    items: [
      ['Tavuk döner dürüm', '1 adet', 650, 38, 70, 24],
      ['Ayran', '1 bardak', 110, 5, 7, 6],
    ],
  },
  {
    name: 'Köfte, piyaz',
    items: [
      ['Izgara köfte', '8 adet', 450, 35, 8, 31],
      ['Ekmek', 'yarım ekmek', 280, 9, 55, 3],
      ['Piyaz', '1 porsiyon', 180, 8, 25, 6],
    ],
  },
]

const SNACK: Template[] = [
  {
    name: 'Protein shake ve muz',
    items: [
      ['Whey protein, sütle', '1 ölçek + 300 ml süt', 310, 34, 17, 11],
      ['Muz', '1 adet', 105, 1, 27, 0],
    ],
  },
  {
    name: 'Kuruyemiş ve kuru üzüm',
    items: [
      ['Karışık kuruyemiş', '50 g', 300, 9, 10, 26],
      ['Kuru üzüm', '40 g', 120, 1, 32, 0],
    ],
  },
  {
    name: 'Simit ve ayran',
    items: [
      ['Simit', '1 adet', 280, 9, 52, 5],
      ['Ayran', '1 bardak', 110, 5, 7, 6],
    ],
  },
]

const DINNER: Template[] = [
  {
    name: 'Kıymalı makarna',
    items: [
      ['Makarna', '150 g (çiğ)', 540, 19, 110, 2],
      ['Kıymalı sos', '1 porsiyon', 330, 26, 8, 22],
      ['Yoğurt', '150 g', 90, 5, 7, 5],
    ],
  },
  {
    name: 'Somon ve fırın patates',
    items: [
      ['Fırın somon', '180 g', 370, 36, 0, 24],
      ['Fırın patates', '300 g', 280, 7, 62, 1],
      ['Zeytinyağlı salata', '1 kase', 140, 1, 6, 14],
    ],
  },
  {
    name: 'Mercimek çorbası, tavuk sote, bulgur',
    items: [
      ['Mercimek çorbası', '1 kase', 180, 10, 27, 4],
      ['Tavuk sote', '1 porsiyon', 380, 40, 10, 20],
      ['Bulgur pilavı', '1 tabak', 330, 8, 62, 5],
    ],
  },
]

const NIGHT: Template[] = [
  {
    name: 'Süzme yoğurt ve granola',
    items: [
      ['Süzme yoğurt', '200 g', 200, 20, 8, 10],
      ['Granola', '50 g', 220, 5, 32, 8],
    ],
  },
  {
    name: 'Süt ve fıstık ezmeli ekmek',
    items: [
      ['Süt', '300 ml', 190, 10, 14, 10],
      ['Fıstık ezmeli ekmek', '2 dilim', 350, 13, 34, 18],
    ],
  },
]

const pad = (n: number) => String(n).padStart(2, '0')

function localDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function scaled(t: Template, factor: number): MealItem[] {
  return t.items.map(([name, amount, kcal, protein, carbs, fat]) => ({
    name,
    amount,
    kcal: Math.round(kcal * factor),
    protein: Math.round(protein * factor),
    carbs: Math.round(carbs * factor),
    fat: Math.round(fat * factor),
  }))
}

/** `start` gününden `now` anına kadar (bugünün geçmiş öğünleri dahil) deneme öğünleri. */
export function buildDemoMeals(start: Date, now: Date, rnd: () => number): Meal[] {
  const meals: Meal[] = []
  const pick = (list: Template[]) => list[Math.floor(rnd() * list.length)]
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  while (day <= now) {
    const date = localDate(day)
    const slots: [Template, number, number][] = [
      [pick(BREAKFAST), 8, 15],
      [pick(LUNCH), 13, 0],
    ]
    // Ara öğün ve gece öğünü her gün yok.
    if (rnd() < 0.75) slots.push([pick(SNACK), 16, 30])
    slots.push([pick(DINNER), 20, 30])
    if (rnd() < 0.6) slots.push([pick(NIGHT), 22, 45])
    slots.forEach(([t, hour, minute], i) => {
      const at = new Date(day)
      at.setHours(hour, minute + Math.floor(rnd() * 20), 0, 0)
      if (at > now) return
      meals.push({
        id: `demo-meal-${date}-${i}`,
        date,
        at: at.toISOString(),
        name: t.name,
        items: scaled(t, 0.95 + rnd() * 0.3),
        demo: true,
      })
    })
    day.setDate(day.getDate() + 1)
  }
  return meals
}
