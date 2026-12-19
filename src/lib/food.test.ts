import { describe, expect, it } from 'vitest'
import { MEAL_SCHEMA, readEstimate } from './food'

describe('öğün tahmini', () => {
  it('Claude cevabını okur: sayıları yuvarlar, eksi değerleri ve adsız kalemleri atar', () => {
    const e = readEstimate(
      {
        is_food: true,
        name: 'Tavuklu pilav',
        items: [
          { name: 'Pilav', amount: '1 tabak (~250 g)', kcal: 402.6, protein: 7, carbs: 80, fat: 6.4 },
          { name: 'Tavuk göğsü', amount: '', kcal: 220, protein: 40, carbs: -1, fat: 5 },
          { name: '  ', amount: '', kcal: 10, protein: 0, carbs: 0, fat: 0 },
        ],
        confidence: 'Medium',
        note: 'Pilavın yağı belli değil.',
      },
      0.0008,
    )
    expect(e).toEqual({
      isFood: true,
      name: 'Tavuklu pilav',
      items: [
        { name: 'Pilav', amount: '1 tabak (~250 g)', kcal: 403, protein: 7, carbs: 80, fat: 6 },
        { name: 'Tavuk göğsü', amount: undefined, kcal: 220, protein: 40, carbs: 0, fat: 5 },
      ],
      confidence: 'medium',
      note: 'Pilavın yağı belli değil.',
      costUsd: 0.0008,
    })
  })

  it('yiyecek yoksa ya da cevap bozuksa söyler', () => {
    expect(readEstimate({ is_food: false, name: '', items: [], confidence: 'high', note: 'Fotoğrafta masa var.' }, 0)?.isFood).toBe(false)
    expect(readEstimate(null, 0)).toBeUndefined()
    expect(readEstimate('metin', 0)).toBeUndefined()
  })

  it('şema yapılandırılmış çıktı kurallarına uyar: tüm alanlar zorunlu, fazlası yok', () => {
    const check = (s: Record<string, unknown>) => {
      if (s.type === 'object') {
        expect(s.additionalProperties).toBe(false)
        expect([...(s.required as string[])].sort()).toEqual(Object.keys(s.properties as object).sort())
        Object.values(s.properties as Record<string, Record<string, unknown>>).forEach(check)
      }
      if (s.type === 'array') check(s.items as Record<string, unknown>)
    }
    check(MEAL_SCHEMA)
  })
})
