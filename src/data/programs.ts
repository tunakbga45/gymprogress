import { db, getSettings, updateSettings, type GymDB } from '../db'
import type { ExercisePrescription, Program, ProgramDay } from '../types'
import raw from './bts.json'
import { GYM_SWAPS, UNAVAILABLE } from './gym'

// Uygulamayla gelen program: PDF'teki 12 haftalık, haftada 5 günlük program
// (bts.json, PDF'ten birebir aktarıldı). İki biçimde sunuluyor:
//  - 6 gün: Upper günü Push ve Pull olarak ikiye bölünür, haftalık set sayısı aynı kalır.
//  - 5 gün: programın özgün düzeni.
// Her ikisinde de hareketler salondaki ekipmana göre uyarlanır (gym.ts).

export const SEED_VERSION = 1
export const PPL6_ID = 'bts-ppl6'
export const ORIGINAL5_ID = 'bts-5'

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

/** Upper günündeki itme hareketleri; geri kalanlar çekiş gününe gider. */
const UPPER_PUSH = new Set([
  '45° Incline Barbell Press',
  '45° Incline DB Press',
  'Cable Crossover Ladder',
  'Pec Deck',
  'High-Cable Lateral Raise',
  'Overhead Cable Triceps Extension (Bar)',
])

const DESCRIPTION = [
  'Her antrenmandan önce 5-10 dk genel ısınma: hafif kardiyo, kol savurma ve çevirme, öne-arkaya ve yana bacak savurma.',
  'Isınma setleri: 1 set ise çalışma ağırlığının ~%60\'ı ile 6-10 tekrar. 2 set: %50 × 6-10, %70 × 4-6. 3 set: %45 × 6-10, %65 × 4-6, %85 × 3-4. 4 set: %45, %60, %75, %85.',
  '1. hafta ve 6. hafta giriş haftası: setler RPE ~7-9, yani 1-3 tekrar yedekte. Diğer haftalarda son set tükenişe gider.',
  'İlk setler son setten biraz daha hafif (daha düşük RPE) tutulur.',
].join('\n')

function adaptToGym(e: RawExercise): RawExercise {
  const swap = GYM_SWAPS[e.name]
  if (swap) {
    return {
      ...e,
      name: swap.use,
      original: e.name,
      substitutions: swap.alternatives,
      notes: [swap.why, e.notes].filter(Boolean).join(' '),
    }
  }
  const substitutions = (e.substitutions ?? []).filter((s) => !UNAVAILABLE.has(s))
  return { ...e, substitutions }
}

function toPPL6(days: RawDay[]): RawDay[] {
  const [upper, lower, pull, push, legs] = days
  return [
    { name: 'Push (Strength Focus)', exercises: upper.exercises.filter((e) => UPPER_PUSH.has(e.name)) },
    { name: 'Pull (Strength Focus)', exercises: upper.exercises.filter((e) => !UPPER_PUSH.has(e.name)) },
    { name: 'Legs (Strength Focus)', exercises: lower.exercises },
    push,
    pull,
    legs,
  ]
}

function build(id: string, name: string, split: (days: RawDay[]) => RawDay[]): Program {
  return {
    id,
    name,
    description: DESCRIPTION,
    builtin: true,
    seedVersion: SEED_VERSION,
    createdAt: '2026-12-19T00:00:00.000Z',
    weeks: source.weeks.map((w) => ({
      number: w.number,
      block: w.block,
      days: split(w.days).map(
        (d, di): ProgramDay => ({
          id: `${id}-w${w.number}-d${di}`,
          name: d.name,
          exercises: d.exercises.map((e, ei) => ({ ...adaptToGym(e), id: `${id}-w${w.number}-d${di}-e${ei}` })),
        }),
      ),
    })),
  }
}

export function builtinPrograms(): Program[] {
  return [
    build(PPL6_ID, 'BTS · 6 gün (Push/Pull/Legs ×2)', toPPL6),
    build(ORIGINAL5_ID, 'BTS · 5 gün (özgün düzen)', (days) => days),
  ]
}

/** Uygulamayla gelen programları ekler ya da yeni sürümleriyle günceller. */
export async function ensureBuiltinPrograms(database: GymDB = db): Promise<void> {
  const programs = builtinPrograms()
  // Tek işlemde: ekran, programlar eklenip etkin program seçilmeden önceki ara hâli görmesin.
  await database.transaction('rw', database.programs, database.settings, async () => {
    for (const p of programs) {
      const existing = await database.programs.get(p.id)
      if (!existing || (existing.seedVersion ?? 0) < SEED_VERSION) await database.programs.put(p)
    }
    const settings = await getSettings(database)
    if (!settings.activeProgramId || !(await database.programs.get(settings.activeProgramId))) {
      await updateSettings({ activeProgramId: PPL6_ID }, database)
    }
  })
}
