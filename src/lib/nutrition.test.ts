import { describe, expect, it } from 'vitest'
import type { BodyEntry, Meal, Settings } from '../types'
import { DEFAULT_TARGETS, addDays, creatineMarkers, dayTotals, macroKcal, ruleText, sumItems, weightRule } from './nutrition'

const today = '2026-12-19'
const settings: Settings = { key: 'settings' }

/** Her gün için bir öğün (verilen kalori). */
function meals(fromDaysAgo: number, kcal = 3400): Meal[] {
  return Array.from({ length: fromDaysAgo + 1 }, (_, i) => {
    const date = addDays(today, -fromDaysAgo + i)
    return { id: date, date, at: `${date}T12:00:00Z`, name: 'Öğün', items: [{ name: 'X', kcal, protein: 130, carbs: 520, fat: 90 }] }
  })
}

/** Haftada iki tartı, haftalık artış `perWeek` kg. */
function weighIns(perWeek: number, days = 28): BodyEntry[] {
  const out: BodyEntry[] = []
  for (let d = days; d >= 0; d -= 3) out.push({ id: `b${d}`, date: addDays(today, -d), weight: 60 + ((days - d) / 7) * perWeek })
  return out
}

describe('toplamlar', () => {
  it('kalemleri ve günü toplar, makrolardan kalori hesaplar', () => {
    expect(sumItems([{ kcal: 100, protein: 10, carbs: 5, fat: 2 }, { kcal: 50, protein: 1, carbs: 10, fat: 0 }])).toEqual({
      kcal: 150,
      protein: 11,
      carbs: 15,
      fat: 2,
    })
    const list = meals(2)
    expect(dayTotals(list, today).kcal).toBe(3400)
    expect(dayTotals(list, '2026-01-01').kcal).toBe(0)
    expect(macroKcal(DEFAULT_TARGETS)).toBe(3410)
  })

  it('gün ekler, ay ve yıl geçişlerinde de', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('kilo kuralı', () => {
  it('haftada 0,25 kg altı artışta 250 kcal artırmayı önerir', () => {
    const rule = weightRule({ body: weighIns(0.1), meals: meals(20), settings, today })
    expect(rule.kind).toBe('increase')
    if (rule.kind !== 'increase') return
    expect(rule.perWeek).toBeCloseTo(0.1, 2)
    expect(rule.next).toEqual({ ...DEFAULT_TARGETS, kcal: 3650, carbs: 580 })
    expect(ruleText(rule, DEFAULT_TARGETS)).toContain('+0,1 kg')
  })

  it('haftada bir tartıyla da çalışır (2 hafta önceki tartıdan başlar)', () => {
    // Bugünden 2, 9, 16 gün önce tartı: son 14 günde yalnızca 7 günlük aralık var.
    const weekly: BodyEntry[] = [16, 9, 2].map((d, i) => ({ id: `w${d}`, date: addDays(today, -d), weight: 60 + i * 0.1 }))
    const rule = weightRule({ body: weekly, meals: meals(20), settings, today })
    expect(rule.kind).toBe('increase')
  })

  it('yeterli artışta devam der', () => {
    const rule = weightRule({ body: weighIns(0.4), meals: meals(20), settings, today })
    expect(rule.kind).toBe('ok')
  })

  it('kayıtlara göre hedefin altında yeniyorsa önce hedefi tutturmasını söyler', () => {
    const rule = weightRule({ body: weighIns(0.1), meals: meals(20, 2800), settings, today })
    expect(rule.kind).toBe('low-intake')
    expect(ruleText(rule, DEFAULT_TARGETS)).toContain('2.800 kcal')
  })

  it('öğün kaydı yoksa bekler', () => {
    const rule = weightRule({ body: weighIns(0.1), meals: [], settings, today })
    expect(rule).toEqual({ kind: 'waiting', ready: addDays(today, 12) })
  })

  it('öğün kaydı yeni başladıysa ilk değerlendirme gününü söyler', () => {
    const rule = weightRule({ body: weighIns(0.1), meals: meals(5), settings, today })
    expect(rule).toEqual({ kind: 'waiting', ready: addDays(today, 7) })
  })

  it('hedef değiştikten sonra 2 hafta bekler', () => {
    const rule = weightRule({ body: weighIns(0.1), meals: meals(20), settings: { ...settings, targetsChangedAt: addDays(today, -6) }, today })
    expect(rule.kind).toBe('waiting')
  })

  it('kreatinin ilk 2 haftasında bekler, sonra su tutma dönemini saymaz', () => {
    const start = addDays(today, -5)
    const during = weightRule({ body: weighIns(0.1), meals: meals(20), settings: { ...settings, creatineStart: start }, today })
    expect(during).toEqual({ kind: 'creatine', until: addDays(start, 14) })
    expect(ruleText(during, DEFAULT_TARGETS)).toContain('beklemede')

    // 20 gün önce başladı: su tutma dönemi bitti ama 2 haftalık temiz tartı henüz yok.
    const after = weightRule({ body: weighIns(0.1), meals: meals(25), settings: { ...settings, creatineStart: addDays(today, -20) }, today })
    expect(after).toEqual({ kind: 'waiting', ready: addDays(today, 6) })

    // Gelecekteki başlangıç kuralı durdurmaz.
    const future = weightRule({ body: weighIns(0.1), meals: meals(20), settings: { ...settings, creatineStart: addDays(today, 3) }, today })
    expect(future.kind).toBe('increase')
  })

  it('kreatin başlangıcını grafikte işaretler', () => {
    expect(creatineMarkers({ ...settings, creatineStart: today })).toEqual([{ date: today, label: 'Kreatin' }])
    expect(creatineMarkers(settings)).toEqual([])
  })
})
