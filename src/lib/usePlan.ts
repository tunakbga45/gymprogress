import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import type { Chat } from '../types'
import { todayLocal } from './format'
import type { DayRef } from './program'

/** Bugün bu antrenman günü için koçtan istenen plan (varsa). */
export function useTodayPlan(day: DayRef | undefined): Chat | undefined {
  const today = todayLocal()
  return useLiveQuery(
    async () => {
      if (!day) return undefined
      const recent = await db.chats.orderBy('updatedAt').reverse().limit(30).toArray()
      return recent.find(
        (c) => c.plan?.date === today && c.plan.weekNumber === day.weekNumber && c.plan.dayIndex === day.dayIndex,
      )
    },
    [today, day?.weekNumber, day?.dayIndex],
  )
}
