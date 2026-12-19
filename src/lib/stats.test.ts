import { describe, expect, it } from 'vitest'
import type { LoggedSet, Workout } from '../types'
import { estimate1RM, exerciseHistory, loggedExerciseNames, previousPerformance } from './stats'

const set = (weight: number | null, reps: number | null, warmup = false): LoggedSet => ({
  weight,
  reps,
  rpe: null,
  warmup,
  done: true,
})

const workout = (id: string, startedAt: string, exercises: Workout['exercises'], finished = true): Workout => ({
  id,
  startedAt,
  finishedAt: finished ? startedAt : undefined,
  title: id,
  exercises,
})

const workouts: Workout[] = [
  workout('w2', '2026-01-08T10:00:00Z', [
    { id: 'a', name: 'bench press', sets: [set(40, 10, true), set(82.5, 8), set(82.5, 7)] },
  ]),
  workout('w1', '2026-01-01T10:00:00Z', [
    { id: 'b', name: 'Bench Press', sets: [set(80, 8), set(80, 6), set(null, null)] },
    { id: 'c', name: 'Squat', sets: [set(100, 5)] },
  ]),
  workout('w3', '2026-01-10T10:00:00Z', [{ id: 'd', name: 'Bench Press', sets: [set(200, 1)] }], false),
]

describe('estimate1RM', () => {
  it('Epley formülünü kullanır', () => {
    expect(estimate1RM(100, 1)).toBe(100)
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 1)
    expect(estimate1RM(0, 5)).toBe(0)
  })
})

describe('exerciseHistory', () => {
  it('büyük/küçük harf farkını yok sayar, ısınma ve boş setleri ve bitmemiş antrenmanı hariç tutar', () => {
    const h = exerciseHistory(workouts, 'Bench Press')
    expect(h.map((p) => p.workoutId)).toEqual(['w1', 'w2'])
    expect(h[0].topWeight).toBe(80)
    expect(h[0].volume).toBe(80 * 8 + 80 * 6)
    expect(h[1].sets).toHaveLength(2)
  })
})

describe('loggedExerciseNames', () => {
  it('en sık yapılanı başa koyar', () => {
    expect(loggedExerciseNames(workouts)).toEqual(['bench press', 'Squat'])
  })
})

describe('previousPerformance', () => {
  it('verilen tarihten önceki son kaydı verir', () => {
    expect(previousPerformance(workouts, 'Bench Press', '2026-01-08T10:00:00Z')?.workoutId).toBe('w1')
    expect(previousPerformance(workouts, 'Bench Press', '2026-01-01T10:00:00Z')).toBeUndefined()
  })
})
