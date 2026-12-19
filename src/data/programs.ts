import { db, getSettings, updateSettings, type GymDB } from '../db'
import type { ExercisePrescription, Program, ProgramDay } from '../types'
import raw from './bts.json'
import { GYM_SWAPS, UNAVAILABLE } from './gym'
import { translateNote } from './notesTr'

// Uygulamayla gelen program: PDF'teki 12 haftalık, haftada 5 günlük program
// (bts.json, PDF'ten birebir aktarıldı), özgün gün düzeniyle. Hareketler
// salondaki ekipmana göre uyarlanır (gym.ts), notlar Türkçeye çevrilir (notesTr.ts).

export const SEED_VERSION = 3
export const BTS_ID = 'bts-5'

/** Artık sunulmayan, telefonda kalmışsa silinen eski programlar. */
const RETIRED_IDS = ['bts-ppl6']

type RawExercise = Omit<ExercisePrescription, 'id'>
interface RawDay {
  name: string
  exercises: RawExercise[]
}
interface RawProgram {
  name: string
  weeks: { number: number; block: string; days: RawDay[] }[]
}

const source = raw as RawProgram

const DESCRIPTION = [
  'Her antrenmandan önce 5-10 dk genel ısınma: hafif kardiyo, kol savurma ve çevirme, öne-arkaya ve yana bacak savurma.',
  'Isınma setleri: 1 set ise çalışma ağırlığının ~%60\'ı ile 6-10 tekrar. 2 set: %50 × 6-10, %70 × 4-6. 3 set: %45 × 6-10, %65 × 4-6, %85 × 3-4. 4 set: %45, %60, %75, %85.',
  '1. hafta ve 6. hafta giriş haftası: setler RPE ~7-9, yani 1-3 tekrar yedekte. Diğer haftalarda son set tükenişe gider.',
  'İlk setler son setten biraz daha hafif (daha düşük RPE) tutulur.',
].join('\n')

function adaptToGym(e: RawExercise): RawExercise {
  const swap = GYM_SWAPS[e.name]
  if (swap) {
    const notes = swap.notes ?? translateNote(e.notes)
    return {
      ...e,
      name: swap.use,
      original: e.name,
      substitutions: swap.alternatives,
      notes: [swap.why, notes].filter(Boolean).join(' '),
    }
  }
  const substitutions = (e.substitutions ?? []).filter((s) => !UNAVAILABLE.has(s))
  return { ...e, substitutions, notes: translateNote(e.notes) }
}

export function builtinProgram(): Program {
  const id = BTS_ID
  return {
    id,
    name: 'Bodybuilding Transformation System · 5 gün',
    description: DESCRIPTION,
    builtin: true,
    seedVersion: SEED_VERSION,
    createdAt: '2026-12-19T00:00:00.000Z',
    weeks: source.weeks.map((w) => ({
      number: w.number,
      block: w.block,
      days: w.days.map(
        (d, di): ProgramDay => ({
          id: `${id}-w${w.number}-d${di}`,
          name: d.name,
          exercises: d.exercises.map((e, ei) => ({ ...adaptToGym(e), id: `${id}-w${w.number}-d${di}-e${ei}` })),
        }),
      ),
    })),
  }
}

/**
 * Uygulamayla gelen programı ekler ya da yeni sürümüyle günceller, artık
 * sunulmayan eski programları siler. Geçmiş antrenmanlara dokunmaz.
 */
export async function ensureBuiltinPrograms(database: GymDB = db): Promise<void> {
  const program = builtinProgram()
  // Tek işlemde: ekran, program eklenip etkin program seçilmeden önceki ara hâli görmesin.
  await database.transaction('rw', database.programs, database.settings, async () => {
    await database.programs.bulkDelete(RETIRED_IDS)
    const existing = await database.programs.get(program.id)
    if (!existing || (existing.seedVersion ?? 0) < SEED_VERSION) await database.programs.put(program)
    const settings = await getSettings(database)
    if (!settings.activeProgramId || !(await database.programs.get(settings.activeProgramId))) {
      await updateSettings({ activeProgramId: BTS_ID }, database)
    }
  })
}
