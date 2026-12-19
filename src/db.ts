import { Dexie, type EntityTable } from 'dexie'
import type { BodyEntry, Chat, Meal, Program, Settings, Workout } from './types'

// Tüm veriler tarayıcının IndexedDB'sinde, yani yalnızca bu cihazda tutulur.
export class GymDB extends Dexie {
  programs!: EntityTable<Program, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  body!: EntityTable<BodyEntry, 'id'>
  settings!: EntityTable<Settings, 'key'>
  chats!: EntityTable<Chat, 'id'>
  meals!: EntityTable<Meal, 'id'>

  constructor(name = 'gymprogress') {
    super(name)
    this.version(1).stores({
      programs: 'id, name',
      workouts: 'id, startedAt, finishedAt, programId',
      body: 'id, date',
      settings: 'key',
    })
    // 2: Koç sohbetleri.
    this.version(2).stores({
      chats: 'id, updatedAt',
    })
    // 3: Beslenme (öğünler).
    this.version(3).stores({
      meals: 'id, date',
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
