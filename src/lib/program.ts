import type { LoggedSet, Program, Workout, ExercisePrescription, LoggedExercise } from '../types'

export interface DayRef {
  weekNumber: number
  dayIndex: number
}

/** Programın tüm günlerini sırayla verir. */
export function flattenDays(program: Program): DayRef[] {
  return [...program.weeks]
    .sort((a, b) => a.number - b.number)
    .flatMap((w) => w.days.map((_, dayIndex) => ({ weekNumber: w.number, dayIndex })))
}

export function findDay(program: Program, ref: DayRef) {
  const week = program.weeks.find((w) => w.number === ref.weekNumber)
  const day = week?.days[ref.dayIndex]
  return week && day ? { week, day } : undefined
}

/**
 * Bu programla tamamlanan son antrenmandan sonraki günü bulur.
 * Hiç antrenman yoksa ilk gün; program bittiyse yine baştan başlar.
 */
export function nextDay(program: Program, workouts: Workout[]): DayRef | undefined {
  const days = flattenDays(program)
  if (days.length === 0) return undefined
  const last = workouts
    .filter((w) => w.programId === program.id && w.finishedAt && w.weekNumber != null && w.dayIndex != null)
    .sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1))[0]
  if (!last) return days[0]
  const i = days.findIndex((d) => d.weekNumber === last.weekNumber && d.dayIndex === last.dayIndex)
  if (i === -1) return days[0]
  return days[(i + 1) % days.length]
}

/** "2-3 min" → 120 saniye, "90 sn" → 90. Aralıkta alt sınır alınır. */
export function parseRestSeconds(rest?: string): number | undefined {
  if (!rest) return undefined
  const m = rest.match(/(\d+(?:[.,]\d+)?)/)
  if (!m) return undefined
  const value = parseFloat(m[1].replace(',', '.'))
  const isSeconds = /\b(s|sn|sec|saniye)\b/i.test(rest)
  return Math.round(isSeconds ? value : value * 60)
}

/** Isınma seti sayısının alt sınırı: "1-2" → 1. */
export function parseWarmupCount(warmup?: string): number {
  if (!warmup) return 0
  const m = warmup.match(/\d+/)
  return m ? parseInt(m[0], 10) : 0
}

export function emptySet(warmup = false): LoggedSet {
  return { weight: null, reps: null, rpe: null, warmup, done: false }
}

export function exerciseFromPrescription(p: ExercisePrescription, id: string): LoggedExercise {
  const warmups = parseWarmupCount(p.warmupSets)
  const working = Math.max(1, p.workingSets || 1)
  return {
    id,
    name: p.name,
    prescription: p,
    sets: [
      ...Array.from({ length: warmups }, () => emptySet(true)),
      ...Array.from({ length: working }, () => emptySet(false)),
    ],
  }
}

/** Hedefi tek satırda özetler: "2 set · 6-8 tekrar · RPE ~6-7 / ~7-8 · 3-5 min". */
export function summarizePrescription(p: ExercisePrescription): string {
  const parts = [`${p.workingSets} set`, `${p.reps} tekrar`]
  if (p.earlyRpe || p.lastRpe) {
    parts.push(`RPE ${[p.earlyRpe, p.lastRpe].filter(Boolean).join(' / ')}`)
  }
  if (p.rest) parts.push(`dinlenme ${p.rest}`)
  return parts.join(' · ')
}
