import { describe, expect, it } from 'vitest'
import { builtinProgram } from '../data/programs'
import { GymDB } from '../db'
import { buildDemoData, clearDemo, loadDemo } from './demo'
import { nextDay } from './program'
import { exerciseHistory } from './stats'

const program = builtinProgram()
const today = new Date('2026-12-19T12:00:00')

describe('deneme verisi', () => {
  const { workouts, body } = buildDemoData(program, today)

  it('ilk 10 haftayı, haftada 5 antrenmanla, bugünden önce üretir', () => {
    expect(workouts).toHaveLength(50)
    expect(new Set(workouts.map((w) => w.weekNumber))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
    expect(workouts.every((w) => w.demo && w.finishedAt && new Date(w.finishedAt) < today)).toBe(true)
    expect(body).toHaveLength(10)
    expect(body.every((b) => b.demo && b.weight! > 55 && b.weight! < 62)).toBe(true)
  })

  it('sıradaki antrenman 11. haftanın ilk günü olur', () => {
    expect(nextDay(program, workouts)).toEqual({ weekNumber: 11, dayIndex: 0 })
  })

  it('setler hedef tekrar aralığında ve ağırlıklar haftalar boyunca artıyor', () => {
    const history = exerciseHistory(workouts, 'Leg Extension')
    expect(history.length).toBeGreaterThan(10)
    expect(history[history.length - 1].topWeight).toBeGreaterThan(history[0].topWeight)
    for (const w of workouts) {
      for (const e of w.exercises) {
        const [low, high] = e.prescription!.reps.split('-').map(Number)
        for (const s of e.sets.filter((x) => !x.warmup)) {
          expect(s.reps!).toBeGreaterThanOrEqual(low)
          expect(s.reps!).toBeLessThanOrEqual(high)
        }
      }
    }
  })

  it('silince yalnızca deneme kayıtları gider', async () => {
    const database = new GymDB('demo-test')
    await database.workouts.put({ id: 'real', startedAt: '2026-12-19T10:00:00Z', finishedAt: '2026-12-19T11:00:00Z', title: 'Gerçek', exercises: [] })
    await database.body.put({ id: 'real-body', date: '2026-12-19', weight: 59 })
    await loadDemo(program, database)
    await loadDemo(program, database) // ikinci kez eklemek çoğaltmaz
    expect(await database.workouts.count()).toBe(51)
    await clearDemo(database)
    expect((await database.workouts.toArray()).map((w) => w.id)).toEqual(['real'])
    expect((await database.body.toArray()).map((b) => b.id)).toEqual(['real-body'])
  })
})
