import type { LoggedSet, Program, ProgramJump, Workout, ExercisePrescription, LoggedExercise } from '../types'

export interface DayRef {
  weekNumber: number
  dayIndex: number
}

/** Programın tüm günlerini sırayla verir. */
export function flattenDays(program: Program): DayRef[] {
  return [...program.weeks]
    .sort((a, b) => a.number - b.number)
    .flatMap((w) => w.days.map((_, dayIndex) => ({ weekNumber: w.number, dayIndex })))
}

export function findDay(program: Program, ref: DayRef) {
  const week = program.weeks.find((w) => w.number === ref.weekNumber)
  const day = week?.days[ref.dayIndex]
  return week && day ? { week, day } : undefined
}

/**
 * Bu programla tamamlanan son antrenmandan sonraki günü bulur.
 * Hiç antrenman yoksa ilk gün; program bittiyse yine baştan başlar.
 * İleri atlama (jump) yapıldıysa, ondan sonra başlatılan bir antrenman bitene kadar atlanan gün gelir.
 */
export function nextDay(program: Program, workouts: Workout[], jump?: ProgramJump): DayRef | undefined {
  const days = flattenDays(program)
  if (days.length === 0) return undefined
  const done = workouts.filter(
    (w) => w.programId === program.id && w.finishedAt && w.weekNumber != null && w.dayIndex != null,
  )
  if (pendingJump(program, done, jump)) return { weekNumber: jump!.weekNumber, dayIndex: jump!.dayIndex }
  const last = done.sort((a, b) => (a.finishedAt! < b.finishedAt! ? 1 : -1))[0]
  if (!last) return days[0]
  const i = days.findIndex((d) => d.weekNumber === last.weekNumber && d.dayIndex === last.dayIndex)
  if (i === -1) return days[0]
  return days[(i + 1) % days.length]
}

/** Atlama hâlâ geçerli mi: bu programa ait, gün programda var ve atlamadan sonra başlayıp biten antrenman yok. */
export function pendingJump(program: Program, workouts: Workout[], jump?: ProgramJump): boolean {
  if (!jump || jump.programId !== program.id || !findDay(program, jump)) return false
  return !workouts.some((w) => w.programId === program.id && w.finishedAt && w.startedAt > jump.at)
}

/**
 * Sıradaki gün ilk bloktaysa (ör. hazırlık bloğu), bir sonraki bloğun ilk
 * gününü verir. Bloksuz programlarda ya da son blokta undefined.
 */
export function nextBlockStart(program: Program, ref: DayRef): (DayRef & { block?: string }) | undefined {
  const weeks = [...program.weeks].sort((a, b) => a.number - b.number)
  const current = weeks.find((w) => w.number === ref.weekNumber)
  if (!current?.block || current.block !== weeks[0]?.block) return undefined
  const target = weeks.find((w) => w.number > current.number && w.block && w.block !== current.block)
  return target ? { weekNumber: target.number, dayIndex: 0, block: target.block } : undefined
}

export interface RestRange {
  /** Aralığın alt ucu (saniye): "hazırsan başla". */
  min: number
  /** Aralığın üst ucu (saniye): dinlenme bitti. */
  max: number
}

/** "2-3 min" → 120-180 saniye, "90 sn" → 90-90. Tek değerde iki uç aynıdır. */
export function parseRestRange(rest?: string): RestRange | undefined {
  if (!rest) return undefined
  const m = rest.match(/(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?/)
  if (!m) return undefined
  const num = (x: string) => parseFloat(x.replace(',', '.'))
  const unit = /\b(s|sn|sec|saniye)\b/i.test(rest) ? 1 : 60
  const a = Math.round(num(m[1]) * unit)
  const b = m[2] ? Math.round(num(m[2]) * unit) : a
  return { min: Math.min(a, b), max: Math.max(a, b) }
}

/** Isınma seti sayısının alt sınırı: "1-2" → 1. */
export function parseWarmupCount(warmup?: string): number {
  if (!warmup) return 0
  const m = warmup.match(/\d+/)
  return m ? parseInt(m[0], 10) : 0
}

export function emptySet(warmup = false): LoggedSet {
  return { weight: null, reps: null, rpe: null, warmup, done: false }
}

export function exerciseFromPrescription(p: ExercisePrescription, id: string): LoggedExercise {
  const warmups = parseWarmupCount(p.warmupSets)
  const working = Math.max(1, p.workingSets || 1)
  return {
    id,
    name: p.name,
    prescription: p,
    sets: [
      ...Array.from({ length: warmups }, () => emptySet(true)),
      ...Array.from({ length: working }, () => emptySet(false)),
    ],
  }
}

/** Hedefin parçaları: ["2 set", "6-8 tekrar", "RPE ~6-7 / ~7-8", "dinlenme 3-5 dk"]. */
export function prescriptionParts(p: ExercisePrescription): string[] {
  const parts = [`${p.workingSets} set`, `${p.reps} tekrar`]
  if (p.earlyRpe || p.lastRpe) {
    parts.push(`RPE ${[p.earlyRpe, p.lastRpe].filter(Boolean).join(' / ')}`)
  }
  if (p.rest) parts.push(`dinlenme ${p.rest.replace(/\bmin\b/, 'dk')}`)
  return parts
}

/** Hedefi tek satırda özetler: "2 set · 6-8 tekrar · RPE ~6-7 / ~7-8 · dinlenme 3-5 dk". */
export function summarizePrescription(p: ExercisePrescription): string {
  return prescriptionParts(p).join(' · ')
}

/** Programın ısınma protokolü: ısınma seti sayısına göre yüzde ve tekrar. */
const WARMUP_PLANS: Record<number, { pct: number; reps: string }[]> = {
  1: [{ pct: 60, reps: '6-10' }],
  2: [
    { pct: 50, reps: '6-10' },
    { pct: 70, reps: '4-6' },
  ],
  3: [
    { pct: 45, reps: '6-10' },
    { pct: 65, reps: '4-6' },
    { pct: 85, reps: '3-4' },
  ],
  4: [
    { pct: 45, reps: '6-10' },
    { pct: 60, reps: '4-6' },
    { pct: 75, reps: '3-5' },
    { pct: 85, reps: '2-4' },
  ],
}

export function warmupPlan(count: number) {
  return WARMUP_PLANS[Math.min(4, count)] ?? []
}

/** Ağırlığı 2,5 kg'lık adımlara yuvarlar. */
export function roundToPlate(kg: number): number {
  return Math.round(kg / 2.5) * 2.5
}
