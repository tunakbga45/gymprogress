import { describe, expect, it } from 'vitest'
import type { LoggedSet, Workout } from '../types'
import { estimate1RM, exerciseHistory, loggedExerciseNames, nearestByDate, previousPerformance, weeklySummary } from './stats'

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

describe('tarihe en yakın nokta', () => {
  const points = [{ date: '2026-12-01' }, { date: '2026-12-05' }, { date: '2026-12-09' }]
  it('aynı gün varsa onu, yoksa en yakını, eşitlikte öncekini seçer', () => {
    expect(nearestByDate(points, '2026-12-05T18:30:00')).toBe(1)
    expect(nearestByDate(points, '2026-12-08T09:00:00')).toBe(2)
    expect(nearestByDate(points, '2026-12-07T20:00:00')).toBe(1)
    expect(nearestByDate(points, '2026-11-01')).toBe(0)
    expect(nearestByDate([], '2026-11-01')).toBe(-1)
  })
})

describe('haftalık özet', () => {
  it('pazartesiden başlayan haftalara böler, ısınmayı saymaz', () => {
    const ws = [
      workout('a', '2026-12-14T18:00:00', [{ id: 'a', name: 'X', sets: [set(20, 10, true), set(40, 10), set(40, 8)] }]),
      workout('b', '2026-12-19T18:00:00', [{ id: 'b', name: 'Y', sets: [set(0, 12), set(null, null)] }]),
      workout('c', '2026-12-13T18:00:00', [{ id: 'c', name: 'X', sets: [set(40, 10)] }]),
      workout('d', '2026-12-18T18:00:00', [], false),
    ]
    const summary = weeklySummary(ws, new Date('2026-12-19T12:00:00'), 2)
    expect(summary.map((w) => w.start)).toEqual(['2026-12-07', '2026-12-14'])
    expect(summary[1]).toEqual({ start: '2026-12-14', workouts: 2, sets: 3, volume: 720 })
    expect(summary[0]).toMatchObject({ workouts: 1, sets: 1 })
  })
})

describe('ağırlıksız setler', () => {
  it('0 kg ile yapılan setler geçmişe girer', () => {
    const h = exerciseHistory([workout('p', '2026-12-10T18:00:00Z', [{ id: 'p', name: 'Pull-Up', sets: [set(0, 9), set(0, 7)] }])], 'Pull-Up')
    expect(h).toHaveLength(1)
    expect(h[0].maxReps).toBe(9)
  })
})
