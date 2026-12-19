import { db, newId, type GymDB } from '../db'
import type { BodyEntry, ExercisePrescription, Meal, Program, ProgramDay, ProgramWeek, Settings, Workout } from '../types'

// 2: öğünler (meals) eklendi. Eski yedekler de yüklenebilir.
export const BACKUP_VERSION = 2

export interface Backup {
  app: 'gymprogress'
  version: number
  exportedAt: string
  programs: Program[]
  workouts: Workout[]
  body: BodyEntry[]
  settings: Settings[]
  meals?: Meal[]
}

export async function exportBackup(database: GymDB = db): Promise<Backup> {
  return {
    app: 'gymprogress',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    programs: await database.programs.toArray(),
    workouts: await database.workouts.toArray(),
    body: await database.body.toArray(),
    settings: await database.settings.toArray(),
    meals: await database.meals.toArray(),
  }
}

/** Yedeği geri yükler. Mevcut tüm verinin yerine geçer. */
export async function restoreBackup(data: unknown, database: GymDB = db): Promise<void> {
  const b = data as Partial<Backup>
  if (!b || b.app !== 'gymprogress' || !Array.isArray(b.workouts) || !Array.isArray(b.programs)) {
    throw new Error('Bu dosya bir Gymprogress yedeği değil.')
  }
  if ((b.version ?? 0) > BACKUP_VERSION) {
    throw new Error('Bu yedek uygulamanın daha yeni bir sürümünden. Önce uygulamayı güncelle.')
  }
  const tables = [database.programs, database.workouts, database.body, database.settings, database.meals]
  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()))
    await database.programs.bulkPut(b.programs!)
    await database.workouts.bulkPut(b.workouts!)
    await database.body.bulkPut(b.body ?? [])
    await database.settings.bulkPut(b.settings ?? [])
    await database.meals.bulkPut(b.meals ?? [])
  })
}

// ---------- Program içe aktarma ----------

const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined)
const numOrStr = (v: unknown) => (typeof v === 'number' ? String(v) : str(v))

function parseExercise(raw: unknown, where: string): ExercisePrescription {
  const e = raw as Record<string, unknown>
  const name = str(e?.name)
  if (!name) throw new Error(`${where}: egzersiz adı (name) eksik.`)
  const sets = Number(e.workingSets ?? e.sets)
  if (!Number.isFinite(sets) || sets < 1) throw new Error(`${where} (${name}): çalışma seti sayısı (workingSets) eksik.`)
  const reps = numOrStr(e.reps)
  if (!reps) throw new Error(`${where} (${name}): tekrar (reps) eksik.`)
  const technique = str(e.technique)
  return {
    id: str(e.id) ?? newId(),
    name,
    technique: technique && technique.toUpperCase() !== 'N/A' ? technique : undefined,
    warmupSets: numOrStr(e.warmupSets),
    workingSets: Math.round(sets),
    reps,
    earlyRpe: numOrStr(e.earlyRpe),
    lastRpe: numOrStr(e.lastRpe),
    rest: str(e.rest),
    substitutions: Array.isArray(e.substitutions) ? e.substitutions.map(str).filter((s): s is string => !!s) : undefined,
    notes: str(e.notes),
  }
}

function parseDay(raw: unknown, where: string): ProgramDay {
  const d = raw as Record<string, unknown>
  const name = str(d?.name)
  if (!name) throw new Error(`${where}: gün adı (name) eksik.`)
  if (!Array.isArray(d.exercises)) throw new Error(`${where} (${name}): egzersiz listesi (exercises) eksik.`)
  return {
    id: str(d.id) ?? newId(),
    name,
    exercises: d.exercises.map((e, i) => parseExercise(e, `${where}, ${name}, egzersiz ${i + 1}`)),
  }
}

/**
 * JSON'dan program okur ve doğrular. Eksik kimlikleri kendisi üretir.
 * Biçim README'de anlatılıyor.
 */
export function parseProgram(data: unknown): Program {
  const p = data as Record<string, unknown>
  const name = str(p?.name)
  if (!name) throw new Error('Programın adı (name) eksik.')
  if (!Array.isArray(p.weeks) || p.weeks.length === 0) throw new Error('Programda hafta (weeks) yok.')
  const weeks: ProgramWeek[] = p.weeks.map((raw, i) => {
    const w = raw as Record<string, unknown>
    const number = Number(w?.number ?? i + 1)
    if (!Array.isArray(w?.days)) throw new Error(`Hafta ${number}: gün listesi (days) eksik.`)
    return {
      number,
      block: str(w.block),
      days: w.days.map((d, j) => parseDay(d, `Hafta ${number}, gün ${j + 1}`)),
    }
  })
  return {
    id: str(p.id) ?? newId(),
    name,
    description: str(p.description),
    weeks,
    createdAt: str(p.createdAt) ?? new Date().toISOString(),
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function readJsonFile(file: File): Promise<unknown> {
  return file.text().then((text) => {
    try {
      return JSON.parse(text)
    } catch {
      throw new Error('Dosya okunamadı: geçerli bir JSON değil.')
    }
  })
}
