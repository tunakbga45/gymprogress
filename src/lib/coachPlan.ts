import { db, newId } from '../db'
import type { Chat } from '../types'
import { userContent } from './coach'
import { buildCoachContext } from './coachContext'
import { runChat, setLastError } from './coachRun'
import { todayLocal } from './format'
import { RULE_LOOKBACK, addDays } from './nutrition'
import { findDay, nextDay, type DayRef } from './program'

// Açılış ekranındaki "Koça sor": o günün antrenmanı için kısa plan. Normal bir
// koç sohbeti olarak kaydedilir; kullanıcı Koç sekmesinde devam edebilir.
// Bu dosya Claude kütüphanesini getirdiği için açılış ekranından sonradan yüklenir.

export function planQuestion(label: string): string {
  return `Bugün bu antrenmanı yapacağım: ${label}. Kısa bir plan ver: her hareket için hedef ağırlık × tekrar (son yapılışlarıma ve uygulamanın önerisine göre) ve hareket başına en fazla bir kısa ipucu. Sonda, gerekiyorsa genel 1-2 not ekle (uyku, kilo, beslenme). Hareket başına tek madde yaz.`
}

/** Planı ister; sohbet kaydedilince kimliğini döner, cevap arkadan gelir. */
export async function askTodayPlan(apiKey: string, day: DayRef): Promise<string | undefined> {
  const [workouts, body, programs, settings, meals] = await Promise.all([
    db.workouts.toArray(),
    db.body.toArray(),
    db.programs.toArray(),
    db.settings.get('settings'),
    db.meals.where('date').aboveOrEqual(addDays(todayLocal(), -RULE_LOOKBACK)).toArray(),
  ])
  const program = programs.find((p) => p.id === settings?.activeProgramId) ?? programs[0]
  const found = program ? findDay(program, day) : undefined
  if (!program || !found) return undefined
  const suggested = nextDay(program, workouts.filter((w) => w.finishedAt), settings?.programJump)
  // Programdaki sıradaki gün değil de başka bir gün seçildiyse, özet o günü anlatsın.
  const picked = !suggested || suggested.weekNumber !== day.weekNumber || suggested.dayIndex !== day.dayIndex
  const now = new Date()
  const at = now.toISOString()
  const context = buildCoachContext({ workouts, body, program, settings, meals, day: picked ? day : undefined, now })
  const label = `Hafta ${found.week.number} · ${found.day.name}`
  const question = planQuestion(label)
  const chat: Chat = {
    id: newId(),
    createdAt: at,
    updatedAt: at,
    title: `Plan: ${label}`,
    entries: [{ role: 'user', content: userContent(question, context), text: question, at, withData: true }],
    lastContext: context,
    plan: { date: todayLocal(), weekNumber: day.weekNumber, dayIndex: day.dayIndex },
  }
  await db.chats.put(chat)
  void runChat(apiKey, chat)
  return chat.id
}

/** Hata alan planı yeniden ister. */
export async function retryPlan(apiKey: string, chat: Chat): Promise<void> {
  const next = setLastError(chat, undefined)
  await db.chats.put(next)
  await runChat(apiKey, next)
}
