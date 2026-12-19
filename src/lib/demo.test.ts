import { describe, expect, it } from 'vitest'
import { builtinProgram } from '../data/programs'
import { GymDB } from '../db'
import { buildDemoData, clearDemo, loadDemo } from './demo'
import { mealTotals, weightRule } from './nutrition'
import { nextDay } from './program'
import { exerciseHistory } from './stats'

const program = builtinProgram()
const today = new Date('2026-12-19T12:00:00')

describe('deneme verisi', () => {
  const { workouts, body, meals } = buildDemoData(program, today)

  it('ilk 10 haftayı, haftada 5 antrenmanla, bugünden önce üretir', () => {
    expect(workouts).toHaveLength(50)
    expect(new Set(workouts.map((w) => w.weekNumber))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
    expect(workouts.every((w) => w.demo && w.finishedAt && new Date(w.finishedAt) < today)).toBe(true)
    // 10 haftalık ölçü (pazartesi), 10 perşembe tartısı, bu haftanın pazartesi ve perşembe tartısı.
    expect(body.filter((b) => b.bodyFat != null)).toHaveLength(10)
    expect(body).toHaveLength(22)
    expect(body.every((b) => b.demo && b.weight! > 55 && b.weight! < 62 && b.date <= '2026-12-19')).toBe(true)
  })

  it('her gün için öğün üretir, bugünün yalnızca geçmiş öğünlerini', () => {
    const days = new Set(meals.map((m) => m.date))
    expect(days.size).toBe(76) // 5 Ekim pazartesiden 19 Aralık'a
    expect(meals.every((m) => m.demo && m.items.length > 0)).toBe(true)
    const todays = meals.filter((m) => m.date === '2026-12-19')
    expect(todays.map((m) => m.name)).toHaveLength(1) // saat 12:00: yalnızca kahvaltı
    const perDay = new Map<string, number>()
    for (const m of meals) perDay.set(m.date, (perDay.get(m.date) ?? 0) + mealTotals(m).kcal)
    perDay.delete('2026-12-19')
    const avg = [...perDay.values()].reduce((a, b) => a + b, 0) / perDay.size
    expect(avg).toBeGreaterThan(3000)
    expect(avg).toBeLessThan(3400)
  })

  it('kilo kuralı deneme verisiyle sonuç verir (haftada iki tartı yeterli)', () => {
    const rule = weightRule({ body, meals, settings: { key: 'settings' }, today: '2026-12-19' })
    expect(['increase', 'ok', 'low-intake']).toContain(rule.kind)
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
    await database.meals.put({ id: 'real-meal', date: '2026-12-19', at: '2026-12-19T08:00:00Z', name: 'Gerçek', items: [] })
    await loadDemo(program, database)
    await loadDemo(program, database) // ikinci kez eklemek çoğaltmaz
    expect(await database.workouts.count()).toBe(51)
    await clearDemo(database)
    expect((await database.workouts.toArray()).map((w) => w.id)).toEqual(['real'])
    expect((await database.body.toArray()).map((b) => b.id)).toEqual(['real-body'])
    expect((await database.meals.toArray()).map((m) => m.id)).toEqual(['real-meal'])
  })
})
