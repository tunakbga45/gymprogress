import { describe, expect, it } from 'vitest'
import { GymDB, getSettings } from '../db'
import { GYM_SWAPS, UNAVAILABLE } from './gym'
import { builtinPrograms, ensureBuiltinPrograms, ORIGINAL5_ID, PPL6_ID } from './programs'

const [ppl6, original5] = builtinPrograms()
const sets = (p: typeof ppl6, week: number) =>
  p.weeks.find((w) => w.number === week)!.days.flatMap((d) => d.exercises).reduce((n, e) => n + e.workingSets, 0)

describe('uygulamayla gelen program', () => {
  it('12 hafta, 6 günlük sürümde haftada 6, özgün sürümde 5 gün', () => {
    expect(ppl6.weeks).toHaveLength(12)
    expect(ppl6.weeks.every((w) => w.days.length === 6)).toBe(true)
    expect(original5.weeks.every((w) => w.days.length === 5)).toBe(true)
    expect(ppl6.weeks[0].days.map((d) => d.name)).toEqual([
      'Push (Strength Focus)',
      'Pull (Strength Focus)',
      'Legs (Strength Focus)',
      'Push (Hypertrophy Focus)',
      'Pull (Hypertrophy Focus)',
      'Legs (Hypertrophy Focus)',
    ])
  })

  it('6 güne bölünce haftalık set sayısı değişmez', () => {
    for (let w = 1; w <= 12; w++) expect(sets(ppl6, w)).toBe(sets(original5, w))
  })

  it('Upper günü itme ve çekiş olarak bölünür', () => {
    const [push, pull] = ppl6.weeks[0].days
    expect(push.exercises.map((e) => e.name)).toContain('45° Incline Barbell Press')
    expect(pull.exercises.map((e) => e.name)).toEqual(['Wide-Grip Pull-Up', 'Pendlay Deficit Row', 'Bayesian Cable Curl'])
  })

  it('salonda olmayan hiçbir hareket ana hareket ya da alternatif olarak kalmaz', () => {
    for (const p of [ppl6, original5]) {
      for (const e of p.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises))) {
        expect(GYM_SWAPS[e.name], e.name).toBeUndefined()
        expect(UNAVAILABLE.has(e.name), e.name).toBe(false)
        for (const s of e.substitutions ?? []) expect(UNAVAILABLE.has(s), `${e.name} → ${s}`).toBe(false)
      }
    }
  })

  it('değiştirilen hareket asıl adını ve nedenini taşır', () => {
    const hack = ppl6.weeks[6].days.flatMap((d) => d.exercises).find((e) => e.original === 'Hack Squat')
    expect(hack?.name).toBe('Smith Machine Squat')
    expect(hack?.notes).toMatch(/Hack squat yok/)
  })

  it('kimlikler tekil ve kararlı', () => {
    const ids = ppl6.weeks.flatMap((w) => w.days.flatMap((d) => [d.id, ...d.exercises.map((e) => e.id)]))
    expect(new Set(ids).size).toBe(ids.length)
    expect(builtinPrograms()[0].weeks[3].days[2].exercises[1].id).toBe(ppl6.weeks[3].days[2].exercises[1].id)
  })

  it('ilk açılışta iki programı ekler ve 6 günlüğü etkin yapar, seçimi sonra ezmez', async () => {
    const database = new GymDB('seed-test')
    await ensureBuiltinPrograms(database)
    expect((await database.programs.toArray()).map((p) => p.id).sort()).toEqual([ORIGINAL5_ID, PPL6_ID].sort())
    expect((await getSettings(database)).activeProgramId).toBe(PPL6_ID)
    await database.settings.put({ key: 'settings', activeProgramId: ORIGINAL5_ID })
    await ensureBuiltinPrograms(database)
    expect((await getSettings(database)).activeProgramId).toBe(ORIGINAL5_ID)
  })
})
