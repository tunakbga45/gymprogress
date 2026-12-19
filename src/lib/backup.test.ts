import { describe, expect, it } from 'vitest'
import { GymDB } from '../db'
import { exportBackup, parseProgram, restoreBackup } from './backup'

describe('parseProgram', () => {
  it('README örneğindeki biçimi okur, eksik kimlikleri üretir, "N/A" tekniğini boş sayar', () => {
    const p = parseProgram({
      name: 'Test',
      weeks: [
        {
          number: 1,
          block: 'Foundation Block',
          days: [
            {
              name: 'Upper (Strength Focus)',
              exercises: [
                {
                  name: '45° Incline Barbell Press',
                  technique: 'N/A',
                  warmupSets: '2-3',
                  workingSets: 2,
                  reps: '6-8',
                  earlyRpe: '~6-7',
                  lastRpe: '~7-8',
                  rest: '3-5 min',
                  substitutions: ['45° Incline DB Press', ''],
                },
              ],
            },
          ],
        },
      ],
    })
    const ex = p.weeks[0].days[0].exercises[0]
    expect(p.id).toBeTruthy()
    expect(ex.id).toBeTruthy()
    expect(ex.technique).toBeUndefined()
    expect(ex.substitutions).toEqual(['45° Incline DB Press'])
    expect(p.weeks[0].block).toBe('Foundation Block')
  })

  it('eksik alanda nerede olduğunu söyleyen bir hata verir', () => {
    expect(() =>
      parseProgram({ name: 'X', weeks: [{ days: [{ name: 'Gün', exercises: [{ name: 'Squat', reps: '5' }] }] }] }),
    ).toThrow(/Hafta 1, gün 1, Gün, egzersiz 1 \(Squat\)/)
    expect(() => parseProgram({ weeks: [] })).toThrow(/adı/)
  })
})

describe('yedek', () => {
  it('dışa aktarılan yedek geri yüklenince aynı veriyi verir', async () => {
    const source = new GymDB('backup-source')
    await source.body.put({ id: 'b1', date: '2026-01-01', weight: 80 })
    await source.workouts.put({ id: 'w1', startedAt: '2026-01-01T10:00:00Z', title: 'A', exercises: [] })
    await source.settings.put({ key: 'settings', activeProgramId: 'p1', creatineStart: '2026-01-01' })
    await source.meals.put({ id: 'm1', date: '2026-01-01', at: '2026-01-01T12:00:00Z', name: 'Öğün', items: [] })
    const backup = await exportBackup(source)

    const target = new GymDB('backup-target')
    await target.body.put({ id: 'old', date: '2025-01-01', weight: 90 })
    await restoreBackup(JSON.parse(JSON.stringify(backup)), target)

    expect(await target.body.toArray()).toEqual([{ id: 'b1', date: '2026-01-01', weight: 80 }])
    expect(await target.workouts.count()).toBe(1)
    expect((await target.settings.get('settings'))?.activeProgramId).toBe('p1')
    expect((await target.settings.get('settings'))?.creatineStart).toBe('2026-01-01')
    expect(await target.meals.count()).toBe(1)
  })

  it('öğün içermeyen eski (1. sürüm) yedeği de yükler', async () => {
    const target = new GymDB('backup-v1')
    await target.meals.put({ id: 'old', date: '2025-01-01', at: '2025-01-01T12:00:00Z', name: 'Eski', items: [] })
    await restoreBackup({ app: 'gymprogress', version: 1, exportedAt: '', programs: [], workouts: [], body: [], settings: [] }, target)
    expect(await target.meals.count()).toBe(0)
  })

  it('başka bir dosyayı reddeder', async () => {
    await expect(restoreBackup({ foo: 1 }, new GymDB('backup-bad'))).rejects.toThrow(/yedeği değil/)
  })
})
