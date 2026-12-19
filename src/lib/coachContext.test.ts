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

describe('koç veri özeti: beslenme ve seçilen gün', () => {
  const meals = [
    { id: 'm1', date: '2026-12-19', at: '2026-12-19T08:00:00Z', name: 'Kahvaltı', items: [{ name: 'Yumurta', kcal: 600, protein: 40, carbs: 30, fat: 35 }] },
    { id: 'm2', date: '2026-12-18', at: '2026-12-18T13:00:00Z', name: 'Pilav', items: [{ name: 'Pilav', kcal: 3000, protein: 100, carbs: 480, fat: 70 }] },
  ]
  const text = buildCoachContext({
    workouts,
    body,
    program,
    settings: { ...settings, creatineStart: '2026-12-15' },
    meals,
    now,
  })

  it('hedefi, bugünü, önceki günleri, kreatini ve kilo kuralını yazar', () => {
    const section = text.slice(text.indexOf('## Beslenme'))
    expect(section).toContain('Günlük hedef: 3.400 kcal, protein 130 g, karbonhidrat 520 g, yağ 90 g')
    expect(section).toContain('Bugün şu ana kadar (1 öğün: Kahvaltı 600 kcal): 600 kcal')
    expect(section).toContain('- 2026-12-18 Cuma: 3.000 kcal')
    expect(section).toContain('Kreatin: 2026-12-15 tarihinde başladı (5. gün)')
    expect(section).toContain('Kilo kuralı (uygulamanın): Kreatin yüklemesi')
  })

  it('öğün yoksa bunu söyler', () => {
    const empty = buildCoachContext({ workouts, body, program, settings, now })
    expect(empty).toContain('Bugün henüz öğün kaydedilmedi.')
    expect(empty).toContain('Son günlerde öğün kaydı yok')
  })

  it('seçilen günü sıradaki günün yerine anlatır', () => {
    const picked = buildCoachContext({ workouts, body, program, settings, now, day: { weekNumber: 3, dayIndex: 1 } })
    expect(picked).toContain('### Seçilen antrenman: Hafta 3 · Lower (Strength Focus)')
    expect(picked).not.toContain('### Sıradaki antrenman')
  })
})
