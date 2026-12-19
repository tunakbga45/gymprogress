import { describe, expect, it } from 'vitest'
import { builtinProgram } from '../data/programs'
import type { Workout } from '../types'
import { exerciseFromPrescription, flattenDays, nextBlockStart, nextDay, parseRestRange, parseWarmupCount, pendingJump } from './program'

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
  const program = builtinProgram()

  it('hiç antrenman yoksa ilk günü verir', () => {
    expect(nextDay(program, [])).toEqual({ weekNumber: 1, dayIndex: 0 })
  })

  it('son tamamlanan günden sonrakini verir, hafta sonunda sonraki haftaya geçer', () => {
    const workouts = [done(program.id, 1, 0, '2026-01-01T10:00:00Z'), done(program.id, 1, 4, '2026-01-05T10:00:00Z')]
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
  it('dinlenme aralığını saniyeye çevirir', () => {
    expect(parseRestRange('3-5 min')).toEqual({ min: 180, max: 300 })
    expect(parseRestRange('1-2 min')).toEqual({ min: 60, max: 120 })
    expect(parseRestRange('2-3 dk')).toEqual({ min: 120, max: 180 })
    expect(parseRestRange('1.5 min')).toEqual({ min: 90, max: 90 })
    expect(parseRestRange('90 sn')).toEqual({ min: 90, max: 90 })
    expect(parseRestRange('60-90 sn')).toEqual({ min: 60, max: 90 })
    expect(parseRestRange(undefined)).toBeUndefined()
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

describe('hazırlık bloğunu kısaltma', () => {
  const program = builtinProgram()
  const jump = { programId: program.id, weekNumber: 6, dayIndex: 0, fromWeek: 4, at: '2026-01-20T12:00:00Z' }
  const week3 = [0, 1, 2, 3, 4].map((d) => done(program.id, 3, d, `2026-01-1${d}T10:00:00Z`))

  it('sıradaki gün hazırlık bloğundaysa bir sonraki bloğun ilk gününü verir', () => {
    expect(nextBlockStart(program, { weekNumber: 4, dayIndex: 0 })).toEqual({ weekNumber: 6, dayIndex: 0, block: 'Ramping Block' })
    expect(nextBlockStart(program, { weekNumber: 1, dayIndex: 3 })?.weekNumber).toBe(6)
    expect(nextBlockStart(program, { weekNumber: 6, dayIndex: 0 })).toBeUndefined()
    expect(nextBlockStart(program, { weekNumber: 9, dayIndex: 2 })).toBeUndefined()
  })

  it('atlamadan sonra sıradaki gün 6. hafta olur, geçmiş kayıtlar yerinde kalır', () => {
    expect(nextDay(program, week3)).toEqual({ weekNumber: 4, dayIndex: 0 })
    expect(nextDay(program, week3, jump)).toEqual({ weekNumber: 6, dayIndex: 0 })
    expect(week3).toHaveLength(5)
  })

  it('atlamadan önce başlayıp sonra biten antrenman atlamayı bozmaz', () => {
    const late = { ...done(program.id, 3, 4, '2026-01-20T13:00:00Z'), startedAt: '2026-01-20T11:30:00Z' }
    expect(nextDay(program, [...week3, late], jump)).toEqual({ weekNumber: 6, dayIndex: 0 })
  })

  it('atlamadan sonra 6. haftanın ilk günü bitince sıra oradan devam eder', () => {
    const w6 = done(program.id, 6, 0, '2026-01-21T10:00:00Z')
    expect(pendingJump(program, [...week3, w6], jump)).toBe(false)
    expect(nextDay(program, [...week3, w6], jump)).toEqual({ weekNumber: 6, dayIndex: 1 })
  })

  it('başka programın atlaması sayılmaz', () => {
    expect(nextDay(program, week3, { ...jump, programId: 'other' })).toEqual({ weekNumber: 4, dayIndex: 0 })
  })
})
