const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' })
const weekdayFmt = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })

/** "2026-12-19" gibi saatsiz tarihleri yerel gece yarısı olarak okur (UTC değil). */
export function toDate(value: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value)
}

/** Yerel takvim günü sayısı; iki tarih arasındaki gün farkını saatten bağımsız verir. */
export function dayNumber(value: string): number {
  const d = toDate(value)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}

export const formatDate = (iso: string) => dateFmt.format(toDate(iso))
export const formatShortDate = (iso: string) => shortFmt.format(toDate(iso))
export const formatWeekday = (iso: string) => weekdayFmt.format(toDate(iso))

export function formatNumber(n: number, digits = 1): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: digits })
}

export function formatDuration(startIso: string, endIso: string): string {
  const minutes = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000)
  if (minutes < 60) return `${minutes} dk`
  return `${Math.floor(minutes / 60)} sa ${minutes % 60} dk`
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Yerel saate göre bugünün tarihi, YYYY-MM-DD. */
export function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Virgüllü ondalığı da kabul eden sayı okuma. Boşsa null. */
export function parseNumber(value: string): number | null {
  const trimmed = value.trim().replace(',', '.')
  if (trimmed === '') return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}
