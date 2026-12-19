import { describe, expect, it } from 'vitest'
import { createSampleProgram } from '../data/sampleProgram'
import type { Workout } from '../types'
import { exerciseFromPrescription, flattenDays, nextDay, parseRestSeconds, parseWarmupCount } from './program'

const done = (programId: string, weekNumber: number, dayIndex: number, finishedAt: string): Workout => ({
  id: `${weekNumber}-${dayIndex}-${finishedAt}`,
  startedAt: finishedAt,
  finishedAt,
  title: 't',
  programId,
  weekNumber,
  dayIndex,
  exercises: [],
})

describe('nextDay', () => {
  const program = createSampleProgram()

  it('hiç antrenman yoksa ilk günü verir', () => {
    expect(nextDay(program, [])).toEqual({ weekNumber: 1, dayIndex: 0 })
  })

  it('son tamamlanan günden sonrakini verir, hafta sonunda sonraki haftaya geçer', () => {
    const workouts = [done(program.id, 1, 0, '2026-01-01T10:00:00Z'), done(program.id, 1, 3, '2026-01-05T10:00:00Z')]
    expect(nextDay(program, workouts)).toEqual({ weekNumber: 2, dayIndex: 0 })
  })

  it('başka programların ve bitmemiş antrenmanların kaydını saymaz', () => {
    const unfinished = { ...done(program.id, 2, 2, '2026-01-09T10:00:00Z'), finishedAt: undefined }
    const workouts = [done(program.id, 1, 1, '2026-01-02T10:00:00Z'), done('other', 3, 0, '2026-01-08T10:00:00Z'), unfinished]
    expect(nextDay(program, workouts)).toEqual({ weekNumber: 1, dayIndex: 2 })
  })

  it('program bitince baştan başlar', () => {
    const days = flattenDays(program)
    const last = days[days.length - 1]
    expect(nextDay(program, [done(program.id, last.weekNumber, last.dayIndex, '2026-02-01T10:00:00Z')])).toEqual(days[0])
  })
})

describe('ayrıştırıcılar', () => {
  it('dinlenme süresini saniyeye çevirir', () => {
    expect(parseRestSeconds('3-5 min')).toBe(180)
    expect(parseRestSeconds('1.5 min')).toBe(90)
    expect(parseRestSeconds('90 sn')).toBe(90)
    expect(parseRestSeconds(undefined)).toBeUndefined()
  })

  it('ısınma seti aralığının alt sınırını alır', () => {
    expect(parseWarmupCount('2-3')).toBe(2)
    expect(parseWarmupCount(undefined)).toBe(0)
  })

  it('hedeften ısınma + çalışma setlerini oluşturur', () => {
    const ex = exerciseFromPrescription({ id: 'p', name: 'Squat', warmupSets: '2-3', workingSets: 3, reps: '6-8' }, 'x')
    expect(ex.sets.map((s) => s.warmup)).toEqual([true, true, false, false, false])
  })
})
