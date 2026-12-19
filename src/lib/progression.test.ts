import { describe, expect, it } from 'vitest'
import type { ExercisePrescription } from '../types'
import { parseRange, progressionAdvice, weightStep } from './progression'
import type { ExercisePoint } from './stats'

const rx = (reps: string, earlyRpe?: string, lastRpe = '10'): ExercisePrescription => ({
  id: 'x',
  name: 'x',
  workingSets: 3,
  reps,
  earlyRpe,
  lastRpe,
})

const prev = (sets: [number, number, number?][]): ExercisePoint => ({
  workoutId: 'w',
  date: '2026-12-10T18:00:00Z',
  e1rm: 0,
  topWeight: 0,
  volume: 0,
  maxReps: 0,
  sets: sets.map(([weight, reps, rpe]) => ({ weight, reps, rpe: rpe ?? null })),
})

describe('ağırlık artırma önerisi', () => {
  it('aralığı okur', () => {
    expect(parseRange('8-10')).toEqual([8, 10])
    expect(parseRange('12')).toEqual([12, 12])
    expect(parseRange('~7-8')).toEqual([7, 8])
    expect(parseRange(undefined)).toBeUndefined()
  })

  it('tüm setler üst sınırda ve RPE hedefte: plakalı harekette +2,5 kg', () => {
    const a = progressionAdvice(rx('8-10', '~8-9'), 'Smith Machine Bench Press', prev([[60, 10, 8], [60, 10, 9], [60, 10, 10]]))
    expect(a?.kind).toBe('increase')
    expect(a?.target).toBe(62.5)
    expect(a?.short).toBe('62,5 kg dene (+2,5)')
  })

  it('dambıl: 10 kg üstü +2,5, altı +1 kg', () => {
    expect(weightStep('45° Incline DB Press', 22.5)).toBe(2.5)
    expect(weightStep('DB Lateral Raise', 8)).toBe(1)
    expect(weightStep('High-Cable Lateral Raise', 5)).toBe(1)
    expect(weightStep('Pec Deck', 40)).toBe(2.5)
  })

  it('arada kaldıysa aynı ağırlıkla devam', () => {
    const a = progressionAdvice(rx('8-10'), 'Pec Deck', prev([[40, 10], [40, 9], [40, 8]]))
    expect(a?.kind).toBe('keep')
    expect(a?.text).toBe('40 kg ile devam et, her sette 10 tekrara ulaşmaya çalış.')
  })

  it('en iyi set alt sınırın altındaysa azalt (ör. tekrar aralığı yükseldiğinde)', () => {
    const a = progressionAdvice(rx('10-12'), 'Pec Deck', prev([[50, 8], [50, 7]]))
    expect(a?.kind).toBe('decrease')
  })

  it('üst sınırda ama RPE hedefin üstündeyse artırmaz', () => {
    const a = progressionAdvice(rx('8-10', '~7-8', '~8-9'), 'Pec Deck', prev([[40, 10, 9], [40, 10, 9]]))
    expect(a?.kind).toBe('rpe')
  })

  it('RPE girilmemişse yalnızca tekrara bakar', () => {
    expect(progressionAdvice(rx('8-10', '~7-8', '~8-9'), 'Pec Deck', prev([[40, 10], [40, 10]]))?.kind).toBe('increase')
  })

  it('yalnızca en ağır setlere bakar', () => {
    const a = progressionAdvice(rx('8-10'), 'Barbell Bench Press', prev([[60, 10], [55, 8]]))
    expect(a?.kind).toBe('increase')
    expect(a?.target).toBe(62.5)
  })

  it('ağırlıksız barfiks üst sınırdaysa kemer önerir', () => {
    const a = progressionAdvice(rx('8-10'), 'Wide-Grip Pull-Up', prev([[0, 10], [0, 10]]))
    expect(a?.short).toBe('Kemerle +2,5 kg tak')
    expect(progressionAdvice(rx('8-10'), 'Wide-Grip Pull-Up', prev([[0, 7], [0, 6]]))?.kind).toBe('keep')
  })

  it('geçmiş yoksa öneri yok', () => {
    expect(progressionAdvice(rx('8-10'), 'Pec Deck', undefined)).toBeUndefined()
  })
})
