import { dayNumber } from './format'
import type { LoggedSet, Workout } from '../types'

/** Epley formülüyle tahmini 1 tekrar maksimum. */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

/** Çalışma seti, tekrar girilmiş. Ağırlık 0 olabilir: ağırlıksız barfiks, dips, leg raise. */
function isValidWorkSet(s: LoggedSet): s is LoggedSet & { weight: number; reps: number } {
  return !s.warmup && s.weight != null && s.reps != null && s.weight >= 0 && s.reps > 0
}

export interface ExercisePoint {
  workoutId: string
  date: string
  /** En iyi setin tahmini 1RM değeri. */
  e1rm: number
  /** En ağır çalışma seti. */
  topWeight: number
  /** Toplam hacim: ağırlık × tekrar, ısınma hariç. */
  volume: number
  /** Bir sette yapılan en çok tekrar. */
  maxReps: number
  sets: { weight: number; reps: number; rpe: number | null }[]
}

export function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase('tr-TR')
}

/** Bir egzersizin tamamlanmış antrenmanlardaki geçmişi, eskiden yeniye. */
export function exerciseHistory(workouts: Workout[], exerciseName: string): ExercisePoint[] {
  const key = normalizeName(exerciseName)
  const points: ExercisePoint[] = []
  for (const w of workouts) {
    if (!w.finishedAt) continue
    const sets = w.exercises
      .filter((e) => normalizeName(e.name) === key)
      .flatMap((e) => e.sets.filter(isValidWorkSet))
    if (sets.length === 0) continue
    points.push({
      workoutId: w.id,
      date: w.startedAt,
      e1rm: Math.max(...sets.map((s) => estimate1RM(s.weight, s.reps))),
      topWeight: Math.max(...sets.map((s) => s.weight)),
      volume: sets.reduce((sum, s) => sum + s.weight * s.reps, 0),
      maxReps: Math.max(...sets.map((s) => s.reps)),
      sets: sets.map((s) => ({ weight: s.weight, reps: s.reps, rpe: s.rpe })),
    })
  }
  return points.sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** Kayıtlı tüm egzersiz adları, en sık yapılandan aza. */
export function loggedExerciseNames(workouts: Workout[]): string[] {
  const counts = new Map<string, { name: string; count: number }>()
  for (const w of workouts) {
    if (!w.finishedAt) continue
    for (const e of w.exercises) {
      if (!e.sets.some(isValidWorkSet)) continue
      const key = normalizeName(e.name)
      const entry = counts.get(key) ?? { name: e.name.trim(), count: 0 }
      entry.count++
      counts.set(key, entry)
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).map((e) => e.name)
}

/** Bu egzersizin, verilen antrenmandan önceki son performansı. */
export function previousPerformance(workouts: Workout[], exerciseName: string, beforeIso: string) {
  const history = exerciseHistory(workouts, exerciseName).filter((p) => p.date < beforeIso)
  return history[history.length - 1]
}

/**
 * Verilen tarihe takvim günü olarak en yakın noktanın sırası. Eşitlikte
 * önceki tarih seçilir. Nokta yoksa -1.
 */
export function nearestByDate(points: { date: string }[], date: string): number {
  const target = dayNumber(date)
  let best = -1
  let bestDiff = Infinity
  let bestDay = Infinity
  points.forEach((p, i) => {
    const day = dayNumber(p.date)
    const diff = Math.abs(day - target)
    if (diff < bestDiff || (diff === bestDiff && day < bestDay)) {
      best = i
      bestDiff = diff
      bestDay = day
    }
  })
  return best
}

export interface WeekSummary {
  /** Haftanın pazartesisi, YYYY-MM-DD. */
  start: string
  workouts: number
  /** Tekrar girilmiş çalışma setleri (ısınma hariç). */
  sets: number
  /** Ağırlık × tekrar, ısınma hariç. */
  volume: number
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Son `weeks` haftanın (bu hafta dahil, pazartesiden başlayarak) özeti, eskiden yeniye. */
export function weeklySummary(workouts: Workout[], now = new Date(), weeks = 8): WeekSummary[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const result: WeekSummary[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(monday)
    start.setDate(start.getDate() - 7 * i)
    result.push({ start: localDate(start), workouts: 0, sets: 0, volume: 0 })
  }
  const first = dayNumber(result[0].start)
  for (const w of workouts) {
    if (!w.finishedAt) continue
    const index = Math.floor((dayNumber(w.startedAt) - first) / 7)
    const week = result[index]
    if (!week) continue
    week.workouts++
    for (const e of w.exercises) {
      for (const s of e.sets) {
        if (!isValidWorkSet(s)) continue
        week.sets++
        week.volume += s.weight * s.reps
      }
    }
  }
  return result
}
