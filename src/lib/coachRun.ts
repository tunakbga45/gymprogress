import { db } from '../db'
import type { Chat, ChatEntry } from '../types'
import { askClaude, errorMessage, isAbort } from './claude'
import { COACH_SYSTEM, toApiMessages } from './coach'
import { beginRun, endRun, updateRun } from './runStore'

export { getRun, stopRun, subscribeRun } from './runStore'

/** Son mesaja (kullanıcının sorusu) hata yazar ya da hatayı kaldırır. */
export function setLastError(c: Chat, error: string | undefined): Chat {
  const entries = [...c.entries]
  entries[entries.length - 1] = { ...entries[entries.length - 1], error }
  return { ...c, entries }
}

/** Sohbetin son sorusunu Claude'a gönderir ve cevabı sohbete ekler. */
export async function runChat(apiKey: string, c: Chat): Promise<void> {
  const own = beginRun(c.id)
  if (!own) return
  let partial = ''
  const append = (entry: ChatEntry) => db.chats.put({ ...c, entries: [...c.entries, entry], updatedAt: entry.at })
  try {
    const result = await askClaude({
      apiKey,
      system: COACH_SYSTEM,
      messages: toApiMessages(c.entries),
      signal: own.signal,
      onText: (delta) => {
        partial += delta
        updateRun(c.id, partial)
      },
    })
    if (result.stopReason === 'refusal') {
      await db.chats.put(setLastError(c, 'Claude bu soruya cevap vermedi. Soruyu farklı şekilde sormayı dene.'))
    } else {
      await append({
        role: 'assistant',
        content: result.content,
        text: result.text,
        at: new Date().toISOString(),
        costUsd: result.costUsd,
        cut: result.stopReason === 'max_tokens' || result.stopReason === 'model_context_window_exceeded' || undefined,
      })
    }
  } catch (e) {
    if (isAbort(e)) {
      // Durdurulan cevabın gelen kısmı kalır.
      const text = partial.trimEnd()
      if (text) await append({ role: 'assistant', content: [{ type: 'text', text }], text, at: new Date().toISOString(), cut: true })
    } else {
      await db.chats.put(setLastError(c, errorMessage(e)))
    }
  } finally {
    endRun()
  }
}
