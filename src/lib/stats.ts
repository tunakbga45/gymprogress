import type { LoggedSet, Workout } from '../types'

/** Epley formülüyle tahmini 1 tekrar maksimum. */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

function isValidWorkSet(s: LoggedSet): s is LoggedSet & { weight: number; reps: number } {
  return !s.warmup && s.weight != null && s.reps != null && s.weight > 0 && s.reps > 0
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
