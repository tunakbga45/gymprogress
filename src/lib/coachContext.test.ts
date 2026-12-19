import { describe, expect, it } from 'vitest'
import { builtinProgram } from '../data/programs'
import { buildCoachContext } from './coachContext'
import { buildDemoData } from './demo'

const program = builtinProgram()
const now = new Date('2026-12-19T12:00:00')
const { workouts, body } = buildDemoData(program, now)
const settings = { key: 'settings' as const, heightCm: 179, coachNotes: 'Hedefim kas kazanmak.' }

describe('koç veri özeti', () => {
  const text = buildCoachContext({ workouts, body, program, settings, now })

  it('bugünü, profili, sıradaki antrenmanı ve uygulamanın önerisini içerir', () => {
    expect(text).toContain('Bugün: 2026-12-19 Cumartesi')
    expect(text).toContain('Boy: 179 cm')
    expect(text).toContain('Hedefim kas kazanmak.')
    expect(text).toContain('### Sıradaki antrenman: Hafta 11 · Upper (Strength Focus)')
    expect(text).toContain('Uygulamanın önerisi:')
    expect(text).toContain('Son yapılış')
    expect(text).toContain('## Salon')
  })

  it('deneme verisini işaretler', () => {
    expect(text).toContain('deneme verisi')
  })

  it('son 10 antrenmanı ayrıntılı verir, gerisini yalnızca hareket geçmişinde', () => {
    const section = text.slice(text.indexOf('## Son antrenmanlar'), text.indexOf('## Hareket geçmişi'))
    expect(section).toContain('toplam 50 antrenmanın son 10 tanesi')
    expect(section.match(/^- \d{4}-\d{2}-\d{2}/gm)).toHaveLength(10)
  })

  it('aynı veriyle aynı metni üretir (önbellek için)', () => {
    const later = new Date('2026-12-19T21:30:00')
    expect(buildCoachContext({ workouts, body, program, settings, now: later })).toBe(text)
  })

  it('makul uzunlukta kalır', () => {
    // Kabaca 4 karakter ≈ 1 token; 60 bin karakter ≈ 15 bin token.
    expect(text.length).toBeLessThan(60_000)
  })

  it('hiç kayıt yokken de çalışır', () => {
    const empty = buildCoachContext({ workouts: [], body: [], program, now })
    expect(empty).toContain('Henüz tamamlanmış antrenman yok.')
    expect(empty).toContain('Daha önce kaydedilmemiş.')
    expect(empty).not.toContain('deneme verisi')
  })

  it('süren antrenmanı gösterir', () => {
    const active = { ...workouts[workouts.length - 1], id: 'x', finishedAt: undefined, demo: undefined }
    expect(buildCoachContext({ workouts: [...workouts, active], body, program, now })).toContain('## Şu an süren antrenman')
  })
})
