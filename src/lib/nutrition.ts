import type { BodyEntry, Meal, MealItem, NutritionTargets, Settings } from '../types'
import { dayNumber, formatNumber, formatShortDate, toDate } from './format'

// Beslenme hesapları: günlük toplamlar, hedefler ve kilo alım kuralı.

/** Hacim dönemi için başlangıç hedefi; Beslenme ayarlarından değiştirilebilir. */
export const DEFAULT_TARGETS: NutritionTargets = { kcal: 3400, protein: 130, fat: 90, carbs: 520 }

/** Kilo kuralı: 2 hafta boyunca haftada bundan az alınırsa kalori artırılır. */
export const MIN_WEEKLY_GAIN = 0.25
export const KCAL_STEP = 250
/** Artırılan kalorinin karşılığı, çoğu karbonhidrattan (60 g ≈ 240 kcal). */
export const CARBS_STEP = 60
/** Kural kaç günlük tartıya bakar. */
export const RULE_DAYS = 14
/** 2 hafta öncesinde tartı yoksa en fazla bu kadar geriye bakılır; öğünler de bu kadar gün için okunur. */
export const RULE_LOOKBACK = 21
/** İlk ve son tartı arasında en az bu kadar gün olmalı. */
const MIN_SPAN_DAYS = 12
/** Kreatin başlayınca su tutma yüzünden kilo kuralı bu kadar gün beklemede kalır. */
export const CREATINE_WAIT_DAYS = 14
/** Hedefin altında yemek: kayıtlı günlerin ortalaması hedeften bu kadar düşükse. */
const LOW_INTAKE_MARGIN = 250
const MIN_LOGGED_DAYS = 5

export type Totals = Pick<MealItem, 'kcal' | 'protein' | 'carbs' | 'fat'>

export function targetsOf(settings?: Settings): NutritionTargets {
  return settings?.nutritionTargets ?? DEFAULT_TARGETS
}

export function sumItems(items: Totals[]): Totals {
  return items.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fat: t.fat + i.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export const mealTotals = (meal: Pick<Meal, 'items'>) => sumItems(meal.items)

export function dayTotals(meals: Meal[], date: string): Totals {
  return sumItems(meals.filter((m) => m.date === date).map(mealTotals))
}

/** Makrolardan hesaplanan kalori (protein ve karbonhidrat 4, yağ 9 kcal/g). */
export function macroKcal(t: Pick<Totals, 'protein' | 'carbs' | 'fat'>): number {
  return t.protein * 4 + t.carbs * 4 + t.fat * 9
}

const pad = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD tarihine gün ekler (eksi de olabilir). */
export function addDays(date: string, days: number): string {
  const d = toDate(date)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Kreatinin su tutma dönemi: [başlangıç, bitiş). Başlamadıysa undefined. */
export function creatineWindow(settings: Settings | undefined, today: string): { start: string; end: string } | undefined {
  const start = settings?.creatineStart
  if (!start || start > today) return undefined
  return { start, end: addDays(start, CREATINE_WAIT_DAYS) }
}

export type WeightRule =
  /** Kreatin yüklemesi: kural bekliyor. */
  | { kind: 'creatine'; until: string }
  /** Yeterli tartı yok. ready: kuralın en erken çalışacağı gün (yeni başlangıç varsa). */
  | { kind: 'waiting'; ready?: string }
  | { kind: 'ok'; perWeek: number }
  /** Kilo artışı yavaş ama kayıtlara göre hedefin altında yeniyor. */
  | { kind: 'low-intake'; perWeek: number; avgKcal: number; days: number }
  /** Kilo artışı yavaş: kaloriyi artır. */
  | { kind: 'increase'; perWeek: number; next: NutritionTargets }

interface RuleData {
  body: BodyEntry[]
  /** Son RULE_LOOKBACK günün öğünleri (daha eskisi gerekmez). */
  meals: Meal[]
  settings?: Settings
  today: string
}

/** Tartıların en küçük kareler eğimi, kg/hafta. */
function weeklySlope(points: { day: number; kg: number }[]): number {
  const n = points.length
  const mx = points.reduce((s, p) => s + p.day, 0) / n
  const my = points.reduce((s, p) => s + p.kg, 0) / n
  let num = 0
  let den = 0
  for (const p of points) {
    num += (p.day - mx) * (p.kg - my)
    den += (p.day - mx) ** 2
  }
  return den === 0 ? 0 : (num / den) * 7
}

/**
 * Kilo kuralı: son 2 haftada haftada +0,25 kg'dan az alındıysa günlük kaloriyi
 * 250 artır. Eğim, 2 hafta önceki (ya da ondan hemen önceki) tartıdan bugüne
 * kadarki tartılardan hesaplanır; böylece haftada 1-2 kez tartılınca da çalışır.
 * Öğün kaydına başlanan, hedefin en son değiştiği ve kreatinin su tutma dönemi
 * bittiği günden önceye bakmaz.
 */
export function weightRule({ body, meals, settings, today }: RuleData): WeightRule {
  const targets = targetsOf(settings)
  const creatine = creatineWindow(settings, today)
  if (creatine && today < creatine.end) return { kind: 'creatine', until: creatine.end }

  const windowStart = addDays(today, -RULE_DAYS)
  const firstMeal = meals.reduce<string | undefined>((min, m) => (!min || m.date < min ? m.date : min), undefined)
  const starts = [creatine?.end, settings?.targetsChangedAt, firstMeal ?? today].filter((d): d is string => !!d)
  const lower = starts.reduce((max, d) => (d > max ? d : max), addDays(today, -RULE_LOOKBACK))

  const all = body
    .filter((b) => b.weight != null && b.date >= lower && b.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
  // 2 hafta öncesine en yakın (o gün ya da daha önceki) tartıdan başla.
  const anchor = all.findLastIndex((b) => b.date <= windowStart)
  const weights = anchor >= 0 ? all.slice(anchor) : all
  const span = weights.length > 1 ? dayNumber(weights[weights.length - 1].date) - dayNumber(weights[0].date) : 0
  if (span < MIN_SPAN_DAYS) return { kind: 'waiting', ready: lower > windowStart ? addDays(lower, MIN_SPAN_DAYS) : undefined }
  const from = weights[0].date

  const perWeek = weeklySlope(weights.map((b) => ({ day: dayNumber(b.date), kg: b.weight! })))
  if (perWeek >= MIN_WEEKLY_GAIN) return { kind: 'ok', perWeek }

  // Bugün henüz bitmedi; ortalamaya yalnızca önceki günler girer.
  const byDay = new Map<string, number>()
  for (const m of meals) {
    if (m.date < from || m.date >= today) continue
    byDay.set(m.date, (byDay.get(m.date) ?? 0) + mealTotals(m).kcal)
  }
  if (byDay.size >= MIN_LOGGED_DAYS) {
    const avgKcal = [...byDay.values()].reduce((s, k) => s + k, 0) / byDay.size
    if (avgKcal < targets.kcal - LOW_INTAKE_MARGIN) return { kind: 'low-intake', perWeek, avgKcal, days: byDay.size }
  }
  return {
    kind: 'increase',
    perWeek,
    next: { ...targets, kcal: targets.kcal + KCAL_STEP, carbs: targets.carbs + CARBS_STEP },
  }
}

const kg = (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v, 2)} kg`
export const kcalText = (v: number) => `${formatNumber(Math.round(v), 0)} kcal`

/** Kuralın sonucu, ekranda ve koça gönderilen özette kullanılan cümle. */
export function ruleText(rule: WeightRule, targets: NutritionTargets): string {
  switch (rule.kind) {
    case 'creatine':
      return `Kreatin yüklemesi: ilk 2 haftada su tutma kiloyu 1-2 kg artırabilir. Kilo kuralı ${formatShortDate(rule.until)} tarihine kadar beklemede.`
    case 'waiting':
      return rule.ready
        ? `Kilo kuralı 2 haftalık tartıya bakar; ilk değerlendirme ${formatShortDate(rule.ready)} civarı. Haftada 2-3 kez, sabah aç karnına tartıl.`
        : 'Kilo kuralı için son 2 haftada en az 2 tartı gerekiyor (aralarında en az 12 gün). Haftada 2-3 kez, sabah aç karnına tartıl.'
    case 'ok':
      return `Son 2 haftada haftada ${kg(rule.perWeek)}. Hedef (haftada en az +0,25 kg) tutuyor, böyle devam.`
    case 'low-intake':
      return `Kilo artışı yavaş (haftada ${kg(rule.perWeek)}) ama kayıtlı ${rule.days} günde ortalama ${kcalText(rule.avgKcal)} yemişsin. Önce ${kcalText(targets.kcal)} hedefini tuttur.`
    case 'increase':
      return `Son 2 haftada haftada ${kg(rule.perWeek)}: hedefin (en az +0,25 kg) altında. Kural: günlük kaloriyi ${KCAL_STEP} artır.`
  }
}

/** Kilo grafiklerinde kreatin başlangıcı işareti. */
export function creatineMarkers(settings?: Settings): { date: string; label: string }[] {
  return settings?.creatineStart ? [{ date: settings.creatineStart, label: 'Kreatin' }] : []
}
