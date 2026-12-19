// Süren Claude isteğinin durumu. Ekranların dışında tutulur ki başka sekmeye
// geçince cevap yarıda kalmasın; dönünce kaldığı yerden görünür. Claude
// kütüphanesini içe aktarmaz; açılış ekranı da cevabı canlı gösterebilir.

export type RunState = { chatId: string; text: string } | null

let state: RunState = null
let controller: AbortController | null = null
let pendingOpen: string | undefined
const listeners = new Set<() => void>()

function set(next: RunState) {
  state = next
  listeners.forEach((l) => l())
}

export function subscribeRun(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getRun = () => state

export function stopRun() {
  controller?.abort()
}

/** Yeni istek başlatır. Başka bir istek sürüyorsa null döner. */
export function beginRun(chatId: string): AbortController | null {
  if (state) return null
  controller = new AbortController()
  set({ chatId, text: '' })
  return controller
}

export function updateRun(chatId: string, text: string) {
  set({ chatId, text })
}

export function endRun() {
  controller = null
  set(null)
}

/** Koç sekmesi açılınca bu sohbet gösterilsin (ör. açılış ekranındaki plan). */
export function openChatNext(chatId: string) {
  pendingOpen = chatId
}

/** Koç sekmesi açılırken okunur, sonra clearChatToOpen ile silinir. */
export const peekChatToOpen = () => pendingOpen

export function clearChatToOpen() {
  pendingOpen = undefined
}
