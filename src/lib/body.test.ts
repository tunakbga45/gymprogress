import { describe, expect, it } from 'vitest'
import { ffmi, leanMass } from './body'

describe('vücut hesapları', () => {
  it('yağsız kütle ve boya göre düzeltilmiş FFMI', () => {
    const entry = { id: 'x', date: '2026-12-19', weight: 80, bodyFat: 10 }
    expect(leanMass(entry)).toBe(72)
    // 72 / 1,8² = 22,22; 1,8 m'de düzeltme sıfır
    expect(ffmi(entry, 180)).toBeCloseTo(22.22, 2)
    expect(ffmi(entry, undefined)).toBeUndefined()
    expect(leanMass({ id: 'y', date: '2026-12-19', weight: 80 })).toBeUndefined()
  })
})
