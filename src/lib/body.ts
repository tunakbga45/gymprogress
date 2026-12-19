import type { BodyEntry } from '../types'

/** Yağsız kütle: kilo × (1 − yağ oranı). */
export function leanMass(b: BodyEntry): number | undefined {
  return b.weight != null && b.bodyFat != null ? b.weight * (1 - b.bodyFat / 100) : undefined
}

/** Boya göre düzeltilmiş FFMI: yağsız kütle / boy² + 6,1 × (1,8 − boy). */
export function ffmi(b: BodyEntry, heightCm?: number): number | undefined {
  const lean = leanMass(b)
  if (lean == null || !heightCm) return undefined
  const h = heightCm / 100
  return lean / (h * h) + 6.1 * (1.8 - h)
}
