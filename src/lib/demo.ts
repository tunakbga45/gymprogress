import { db, type GymDB } from '../db'
import type { BodyEntry, ExercisePrescription, LoggedSet, Program, Workout } from '../types'
import { buildDemoMeals } from './demoMeals'
import { parseWarmupCount, roundToPlate, warmupPlan } from './program'

// Uygulamayı dolu görmek için deneme verisi: programın ilk N haftası,
// haftada 5 antrenman, haftalık vücut ölçüleri, haftada iki tartı ve her günün
// öğünleri. Tüm kayıtlar demo: true taşır ve clearDemo ile gerçek kayıtlara
// dokunmadan silinir.

export const DEMO_WEEKS = 10

/** Tekrarlanabilir rastgele sayı üreticisi (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hareketin adına göre 59 kg civarı orta seviye birinin başlangıç ağırlığı (kg). */
export function baseWeight(name: string): number {
  const n = name.toLowerCase()
  const rules: [RegExp, number][] = [
    [/pull-up|chin-up/, 2.5],
    [/leg raise|rollout|plank|candlestick|nordic|sissy|reverse nordic/, 0],
    [/hyperextension/, 10],
    [/leg press calf|calf/, 50],
    [/leg press/, 110],
    [/squat/, 65],
    [/rdl|deadlift/, 70],
    [/lunge|split squat|step-up/, 14],
    [/leg extension/, 40],
    [/leg curl/, 32],
    [/hip (ad|ab)duction/, 10],
    [/incline barbell|incline smith/, 50],
    [/barbell bench|smith machine bench/, 57.5],
    [/db bench|incline db press|incline dumbbell/, 20],
    [/shoulder press/, 16],
    [/pendlay|barbell row/, 50],
    [/smith machine row/, 45],
    [/db row|dumbbell row|helms|meadows/, 20],
    [/cable row|seated row/, 45],
    [/pulldown/, 45],
    [/lateral raise/, 5],
    [/rear delt|reverse pec|face pull/, 7.5],
    [/shrug/, 30],
    [/pec deck/, 40],
    [/flye|crossover/, 10],
    [/preacher|concentration/, 9],
    [/hammer curl/, 17.5],
    [/cable curl|bayesian/, 12.5],
    [/curl/, 10],
    [/skull crusher|kickback/, 9],
    [/pressdown|triceps extension|katana/, 22.5],
    [/crunch/, 30],
  ]
  return rules.find(([re]) => re.test(n))?.[1] ?? 20
}

function parseRange(text: string | undefined, fallback: [number, number]): [number, number] {
  const nums = (text ?? '').match(/\d+(?:\.\d+)?/g)?.map(Number) ?? []
  if (nums.length === 0) return fallback
  return [nums[0], nums[1] ?? nums[0]]
}

function round(kg: number, base: number): number {
  if (base === 0) return 0
  return base >= 20 ? roundToPlate(kg) : Math.max(1, Math.round(kg))
}

function exerciseSets(p: ExercisePrescription, week: number, rnd: () => number): LoggedSet[] {
  const base = baseWeight(p.name)
  // Haftada ~%1,5 ilerleme; 6. haftada (yeni blok, giriş haftası) biraz geri çekilir.
  const progress = 1 + 0.015 * (week - 1) - (week >= 6 ? 0.03 : 0)
  const working = round(base * progress * (0.97 + rnd() * 0.06), base)
  const [low, high] = parseRange(p.reps, [8, 10])
  const [earlyLow, earlyHigh] = parseRange(p.earlyRpe, [8, 8])
  const [lastLow, lastHigh] = parseRange(p.lastRpe, [9, 9])

  const warmups = warmupPlan(parseWarmupCount(p.warmupSets)).map(
    (w): LoggedSet => ({
      weight: base === 0 ? 0 : round((working * w.pct) / 100, base),
      reps: parseInt(w.reps, 10),
      rpe: null,
      warmup: true,
      done: true,
    }),
  )
  const sets: LoggedSet[] = []
  // Bazı günler tüm setlerde aralığın üstüne ulaşılır (sonraki sefer ağırlık artırma önerisi çıkar).
  const allTop = rnd() < 0.35
  for (let i = 0; i < p.workingSets; i++) {
    const last = i === p.workingSets - 1
    // İlk set aralığın üstüne yakın, sonraki setlerde yorgunlukla tekrar düşer.
    const reps = allTop ? high : Math.min(high, Math.max(low, Math.round(high - i - rnd() * 1.5)))
    const [a, b] = last ? [lastLow, lastHigh] : [earlyLow, earlyHigh]
    const rpe = Math.round((a + rnd() * (b - a)) * 2) / 2
    sets.push({ weight: working, reps, rpe, warmup: false, done: true })
  }
  return [...warmups, ...sets]
}

/** Pazartesi Upper, salı Lower, perşembe Pull, cuma Push, cumartesi Legs. */
const DAY_OFFSETS = [0, 1, 3, 4, 5]

function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function buildDemoData(program: Program, today = new Date(), weeks = DEMO_WEEKS) {
  const rnd = random(20261219)
  // Son deneme haftası geçen hafta biter; bu hafta sıradaki (11.) haftadır.
  const start = mondayOf(today)
  start.setDate(start.getDate() - 7 * weeks)

  const workouts: Workout[] = []
  const body: BodyEntry[] = []
  const sorted = [...program.weeks].sort((a, b) => a.number - b.number).slice(0, weeks)

  sorted.forEach((week, wi) => {
    week.days.forEach((day, di) => {
      const begin = new Date(start)
      begin.setDate(begin.getDate() + wi * 7 + (DAY_OFFSETS[di] ?? di))
      begin.setHours(18, Math.floor(rnd() * 40), 0, 0)
      const end = new Date(begin.getTime() + (55 + Math.floor(rnd() * 30)) * 60_000)
      workouts.push({
        id: `demo-w${week.number}-d${di}`,
        startedAt: begin.toISOString(),
        finishedAt: end.toISOString(),
        title: `Hafta ${week.number} · ${day.name}`,
        programId: program.id,
        weekNumber: week.number,
        dayIndex: di,
        exercises: day.exercises.map((p, ei) => ({
          id: `demo-w${week.number}-d${di}-e${ei}`,
          name: p.name,
          prescription: p,
          sets: exerciseSets(p, week.number, rnd),
        })),
        demo: true,
      })
    })

    // Her pazartesi sabah tartı; çevre ölçüleri iki haftada bir.
    const date = new Date(start)
    date.setDate(date.getDate() + wi * 7)
    const entry: BodyEntry = {
      id: `demo-body-${wi}`,
      date: localDate(date),
      weight: Math.round((57.6 + 0.14 * wi + (rnd() - 0.5) * 0.4) * 10) / 10,
      bodyFat: Math.round((8.4 + 0.04 * wi + (rnd() - 0.5) * 0.3) * 10) / 10,
      demo: true,
    }
    if (wi % 2 === 0) {
      entry.waist = Math.round((70.5 + 0.08 * wi) * 10) / 10
      entry.chest = Math.round((91 + 0.25 * wi) * 10) / 10
      entry.arm = Math.round((31 + 0.12 * wi) * 10) / 10
      entry.thigh = Math.round((51 + 0.15 * wi) * 10) / 10
    }
    body.push(entry)
  })

  // Haftada ikinci tartı (perşembe) ve bu haftanın tartıları: kilo kuralı haftada
  // 1-2 tartıyla çalışır. Ayrı rastgele dizi; yukarıdaki veriler değişmesin.
  const rnd2 = random(20261220)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  for (let wi = 0; wi <= weeks; wi++) {
    for (const offset of wi < weeks ? [3] : [0, 3]) {
      const date = new Date(start)
      date.setDate(date.getDate() + wi * 7 + offset)
      if (date > end) continue
      body.push({
        id: `demo-weigh-${wi}-${offset}`,
        date: localDate(date),
        weight: Math.round((57.6 + 0.14 * (wi + offset / 7) + (rnd2() - 0.5) * 0.4) * 10) / 10,
        demo: true,
      })
    }
  }

  const meals = buildDemoMeals(start, today, random(20261221))
  return { workouts, body, meals }
}

/** Deneme verisini ekler; önceden eklenmişse yenisiyle değiştirir. */
export async function loadDemo(program: Program, database: GymDB = db) {
  const { workouts, body, meals } = buildDemoData(program)
  await database.transaction('rw', database.workouts, database.body, database.meals, async () => {
    await clearDemo(database)
    await database.workouts.bulkPut(workouts)
    await database.body.bulkPut(body)
    await database.meals.bulkPut(meals)
  })
  return { workouts: workouts.length, body: body.length, meals: meals.length }
}

/** Yalnızca deneme kayıtlarını siler. */
export async function clearDemo(database: GymDB = db) {
  await database.transaction('rw', database.workouts, database.body, database.meals, async () => {
    await database.workouts.bulkDelete(await database.workouts.filter((w) => w.demo === true).primaryKeys())
    await database.body.bulkDelete(await database.body.filter((b) => b.demo === true).primaryKeys())
    await database.meals.bulkDelete(await database.meals.filter((m) => m.demo === true).primaryKeys())
  })
}
