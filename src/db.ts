import { Dexie, type EntityTable } from 'dexie'
import type { BodyEntry, Program, Settings, Workout } from './types'

// Tüm veriler tarayıcının IndexedDB'sinde, yani yalnızca bu cihazda tutulur.
export class GymDB extends Dexie {
  programs!: EntityTable<Program, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  body!: EntityTable<BodyEntry, 'id'>
  settings!: EntityTable<Settings, 'key'>

  constructor(name = 'gymprogress') {
    super(name)
    this.version(1).stores({
      programs: 'id, name',
      workouts: 'id, startedAt, finishedAt, programId',
      body: 'id, date',
      settings: 'key',
    })
  }
}

export const db = new GymDB()

export async function getSettings(database: GymDB = db): Promise<Settings> {
  return (await database.settings.get('settings')) ?? { key: 'settings' }
}

export async function updateSettings(patch: Partial<Omit<Settings, 'key'>>, database: GymDB = db) {
  const current = await getSettings(database)
  await database.settings.put({ ...current, ...patch, key: 'settings' })
}

export function newId(): string {
  return crypto.randomUUID()
}
