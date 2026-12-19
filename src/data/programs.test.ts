import { describe, expect, it } from 'vitest'
import { GymDB, getSettings } from '../db'
import { GYM_SWAPS, UNAVAILABLE } from './gym'
import raw from './bts.json'
import { NOTES_TR } from './notesTr'
import { BTS_ID, SEED_VERSION, builtinProgram, ensureBuiltinPrograms } from './programs'

const program = builtinProgram()

describe('uygulamayla gelen program', () => {
  it('12 hafta, haftada 5 gün, özgün sırayla', () => {
    expect(program.weeks).toHaveLength(12)
    expect(program.weeks.every((w) => w.days.length === 5)).toBe(true)
    expect(program.weeks[0].days.map((d) => d.name)).toEqual([
      'Upper (Strength Focus)',
      'Lower (Strength Focus)',
      'Pull (Hypertrophy Focus)',
      'Push (Hypertrophy Focus)',
      'Legs (Hypertrophy Focus)',
    ])
    expect(program.weeks.map((w) => w.block)).toEqual([
      ...Array(5).fill('Foundation Block'),
      ...Array(7).fill('Ramping Block'),
    ])
  })

  it('salonda olmayan hiçbir hareket ana hareket ya da alternatif olarak kalmaz', () => {
    for (const e of program.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises))) {
      expect(GYM_SWAPS[e.name], e.name).toBeUndefined()
      expect(UNAVAILABLE.has(e.name), e.name).toBe(false)
      for (const s of e.substitutions ?? []) expect(UNAVAILABLE.has(s), `${e.name} → ${s}`).toBe(false)
    }
  })

  it('değiştirilen hareket asıl adını ve nedenini taşır', () => {
    const hack = program.weeks[6].days.flatMap((d) => d.exercises).find((e) => e.original === 'Hack Squat')
    expect(hack?.name).toBe('Smith Machine Squat')
    expect(hack?.notes).toMatch(/Hack squat yok/)
  })

  it('EZ bar artık var: skull crusher programdaki asıl hareketiyle kalır', () => {
    const names = program.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises.map((e) => e.name)))
    expect(names).toContain('EZ-Bar Skull Crusher')
    expect(names).not.toContain('DB Skull Crusher')
  })

  it('PDF\'teki her notun Türkçesi var ve programda İngilizce not kalmaz', () => {
    const english = new Set(
      (raw as { weeks: { days: { exercises: { notes?: string }[] }[] }[] }).weeks.flatMap((w) =>
        w.days.flatMap((d) => d.exercises.map((e) => e.notes).filter((n): n is string => !!n)),
      ),
    )
    for (const n of english) expect(NOTES_TR[n], n).toBeTruthy()
    for (const e of program.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises))) {
      if (e.notes) expect(english.has(e.notes), e.notes).toBe(false)
    }
    const curl = program.weeks[0].days.flatMap((d) => d.exercises).find((e) => e.original === 'Seated Leg Curl')
    expect(curl?.notes).toMatch(/kalçanın kalkmasına/)
    expect(curl?.notes).not.toMatch(/öne doğru eğil/)
  })

  it('kimlikler tekil ve kararlı', () => {
    const ids = program.weeks.flatMap((w) => w.days.flatMap((d) => [d.id, ...d.exercises.map((e) => e.id)]))
    expect(new Set(ids).size).toBe(ids.length)
    expect(builtinProgram().weeks[3].days[2].exercises[1].id).toBe(program.weeks[3].days[2].exercises[1].id)
  })

  it('ilk açılışta programı ekler ve etkin yapar', async () => {
    const database = new GymDB('seed-test')
    await ensureBuiltinPrograms(database)
    expect((await database.programs.toArray()).map((p) => p.id)).toEqual([BTS_ID])
    expect((await getSettings(database)).activeProgramId).toBe(BTS_ID)
  })

  it('telefonda kalan eski 6 günlük programı siler, etkinse 5 günlüğe geçer, antrenmanlara dokunmaz', async () => {
    const database = new GymDB('seed-migrate')
    await database.programs.put({ ...program, id: 'bts-ppl6', seedVersion: 1 })
    await database.programs.put({ ...program, seedVersion: 1 })
    await database.settings.put({ key: 'settings', activeProgramId: 'bts-ppl6' })
    await database.workouts.put({ id: 'w', startedAt: '2026-12-19T10:00:00Z', title: 'A', programId: 'bts-ppl6', exercises: [] })
    await ensureBuiltinPrograms(database)
    expect((await database.programs.toArray()).map((p) => p.id)).toEqual([BTS_ID])
    expect((await database.programs.get(BTS_ID))?.seedVersion).toBe(SEED_VERSION)
    expect((await getSettings(database)).activeProgramId).toBe(BTS_ID)
    expect(await database.workouts.count()).toBe(1)
  })
})
