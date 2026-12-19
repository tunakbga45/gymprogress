import { formatNumber } from './format'
import type { ExercisePoint } from './stats'
import type { ExercisePrescription } from '../types'

// Ağırlık artırma önerisi (çift ilerleme). Kural:
// - Geçen sefer en ağır ağırlıktaki tüm çalışma setlerinde tekrar aralığının
//   üst sınırına, hedef RPE'yi aşmadan ulaştıysan ağırlığı artır.
// - En iyi set bile alt sınıra ulaşmadıysa ağırlığı biraz azalt.
// - Arada kaldıysan aynı ağırlıkla devam et, tekrarı artır.

export type AdviceKind = 'increase' | 'keep' | 'decrease' | 'rpe'

export interface Advice {
  kind: AdviceKind
  /** Antrenman ekranındaki tam cümle. */
  text: string
  /** Açılış sayfasındaki kısa hali. */
  short: string
  /** Önerilen yeni ağırlık (artırırken). */
  target?: number
}

/** "8-10" → [8, 10], "12" → [12, 12]. */
export function parseRange(text?: string): [number, number] | undefined {
  const nums = (text ?? '').match(/\d+(?:[.,]\d+)?/g)?.map((n) => Number(n.replace(',', '.')))
  if (!nums || nums.length === 0) return undefined
  return [nums[0], nums[1] ?? nums[0]]
}

const BODYWEIGHT = /pull-up|chin-up|\bdips?\b/i
const PLATE_LOADED = /barbell|smith|squat|deadlift|\brdl\b|leg press|hip thrust|pendlay|bench press/i
const DUMBBELL = /\bdb\b|dumbbell/i

/** Bir sonraki ağırlık adımı: plakalı hareketlerde ve kemerde 2,5 kg, 10 kg altı dambıl ve kablolarda 1 kg. */
export function weightStep(name: string, weight: number): number {
  if (DUMBBELL.test(name)) return weight < 10 ? 1 : 2.5
  if (PLATE_LOADED.test(name) || BODYWEIGHT.test(name)) return 2.5
  return weight < 10 ? 1 : 2.5
}

const kg = (n: number) => `${formatNumber(n)} kg`

export function progressionAdvice(p: ExercisePrescription, name: string, previous?: ExercisePoint): Advice | undefined {
  const range = parseRange(p.reps)
  if (!previous || previous.sets.length === 0 || !range) return undefined
  const [low, high] = range
  const top = Math.max(...previous.sets.map((s) => s.weight))
  const sets = previous.sets.filter((s) => s.weight === top)
  const best = Math.max(...sets.map((s) => s.reps))
  const lastRpe = parseRange(p.lastRpe)?.[1]
  const earlyRpe = parseRange(p.earlyRpe)?.[1] ?? lastRpe
  const rpeOver = sets.some((s, i) => {
    const limit = i === sets.length - 1 ? lastRpe : earlyRpe
    return s.rpe != null && limit != null && s.rpe > limit
  })

  if (sets.every((s) => s.reps >= high)) {
    if (rpeOver) {
      return {
        kind: 'rpe',
        text: `Tekrarlar tamam ama RPE hedefin üstündeydi. ${kg(top)} ile tekrar dene, daha rahat gelince artır.`,
        short: `${kg(top)} ile tekrar dene`,
      }
    }
    if (top === 0) {
      if (BODYWEIGHT.test(name)) {
        return {
          kind: 'increase',
          text: `Geçen sefer tüm setlerde ${high} tekrara ulaştın. Kemerle 2,5 kg ek ağırlık tak.`,
          short: 'Kemerle +2,5 kg tak',
          target: 2.5,
        }
      }
      return {
        kind: 'increase',
        text: `Geçen sefer tüm setlerde ${high} tekrara ulaştın. Hareketi zorlaştır: inişi yavaşlat ya da ağırlık ekle.`,
        short: 'Hareketi zorlaştır',
      }
    }
    const step = weightStep(name, top)
    const target = top + step
    return {
      kind: 'increase',
      text: `Geçen sefer tüm setlerde ${high} tekrara ulaştın. Ağırlığı artır: ${kg(target)} dene (+${formatNumber(step)}).`,
      short: `${kg(target)} dene (+${formatNumber(step)})`,
      target,
    }
  }
  if (top === 0) {
    return {
      kind: 'keep',
      text: `Ağırlıksız devam et, her sette ${high} tekrara ulaşmaya çalış.`,
      short: `${high} tekrar hedefle`,
    }
  }
  if (best < low) {
    return {
      kind: 'decrease',
      text: `Geçen sefer ${kg(top)} ile en çok ${best} tekrar yaptın, hedef ${p.reps}. Ağırlığı biraz azalt.`,
      short: 'Ağırlığı biraz azalt',
    }
  }
  return {
    kind: 'keep',
    text: `${kg(top)} ile devam et, her sette ${high} tekrara ulaşmaya çalış.`,
    short: `${kg(top)}, ${high} tekrar hedefle`,
  }
}
