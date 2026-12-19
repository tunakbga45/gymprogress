import { GYM_EQUIPMENT, GYM_MISSING, TECHNIQUES } from '../data/gym'
import type { BodyEntry, LoggedExercise, Meal, Program, Settings, Workout } from '../types'
import { ffmi, leanMass } from './body'
import { dayNumber, formatDuration, formatNumber, toDate } from './format'
import { addDays, creatineWindow, dayTotals, kcalText, mealTotals, ruleText, targetsOf, weightRule } from './nutrition'
import { findDay, flattenDays, nextDay, prescriptionParts, type DayRef } from './program'
import { progressionAdvice } from './progression'
import { exerciseHistory, loggedExerciseNames, previousPerformance, weeklySummary, type ExercisePoint } from './stats'

// Koça (Claude'a) gönderilen veri özeti. Aynı veriyle aynı gün her zaman aynı
// metni üretir; böylece veri değişmedikçe yeniden gönderilmez ve önbellekten
// okunur. Uzunluğu sınırlı tutulur: son antrenmanlar ayrıntılı, eskiler yalnızca
// hareket geçmişi olarak.

export interface CoachData {
  workouts: Workout[]
  body: BodyEntry[]
  program?: Program
  settings?: Settings
  /** Son iki haftanın öğünleri. */
  meals?: Meal[]
  /** Ayrıntılı anlatılacak gün; boşsa programdaki sıradaki gün. */
  day?: DayRef
  now: Date
}

const RECENT_WORKOUTS = 10
const HISTORY_POINTS = 6
const BODY_ENTRIES = 16
const MEAL_DAYS = 7

const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

const pad = (n: number) => String(n).padStart(2, '0')
const n = (x: number) => formatNumber(x)

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function dayLabel(iso: string): string {
  const d = toDate(iso)
  return `${isoDay(d)} ${WEEKDAYS[d.getDay()]}`
}

function shortDay(iso: string): string {
  const d = toDate(iso)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`
}

function setText(s: { weight: number | null; reps: number | null; rpe: number | null }): string {
  return `${n(s.weight ?? 0)}×${s.reps}${s.rpe != null ? `@${n(s.rpe)}` : ''}`
}

function exerciseLine(e: LoggedExercise): string | undefined {
  const work = e.sets.filter((s) => !s.warmup && s.reps != null && s.reps > 0)
  const warmups = e.sets.filter((s) => s.warmup && s.reps != null && s.reps > 0).length
  if (work.length === 0 && !e.notes) return undefined
  const parts = [work.length > 0 ? work.map(setText).join(', ') : 'set girilmedi']
  if (warmups > 0) parts.push(`(+${warmups} ısınma seti)`)
  if (e.notes) parts.push(`Not: ${e.notes}`)
  return `  ${e.name}: ${parts.join(' ')}`
}

function workoutBlock(w: Workout): string {
  const head = [dayLabel(w.startedAt), w.title]
  if (w.finishedAt) head.push(formatDuration(w.startedAt, w.finishedAt))
  if (w.demo) head.push('deneme verisi')
  const lines = [`- ${head.join(' · ')}`]
  for (const e of w.exercises) {
    const line = exerciseLine(e)
    if (line) lines.push(line)
  }
  if (w.notes) lines.push(`  Antrenman notu: ${w.notes}`)
  return lines.join('\n')
}

function pointText(p: ExercisePoint): string {
  if (p.topWeight === 0) return `${shortDay(p.date)} ${p.maxReps} tekrar`
  const top = p.sets.filter((s) => s.weight === p.topWeight)
  const reps = Math.max(...top.map((s) => s.reps))
  return `${shortDay(p.date)} ${n(p.topWeight)}×${reps} (e1RM ${formatNumber(p.e1rm, 0)})`
}

function profileSection({ body, settings }: CoachData): string {
  const lines = ['## Profil']
  if (settings?.heightCm) lines.push(`Boy: ${n(settings.heightCm)} cm`)
  const notes = settings?.coachNotes?.trim()
  lines.push(notes ? `Kendisi hakkında yazdığı not: ${notes}` : 'Kendisi hakkında not yazmamış (yaş, hedef vb. bilinmiyor).')
  const sorted = [...body].sort((a, b) => (a.date < b.date ? -1 : 1))
  const lastWeight = [...sorted].reverse().find((b) => b.weight != null)
  const lastFat = [...sorted].reverse().find((b) => b.weight != null && b.bodyFat != null)
  if (lastWeight) lines.push(`Son tartı: ${n(lastWeight.weight!)} kg (${lastWeight.date})`)
  if (lastFat) {
    const lean = leanMass(lastFat)
    const index = ffmi(lastFat, settings?.heightCm)
    const parts = [`yağ oranı %${n(lastFat.bodyFat!)}`]
    if (lean != null) parts.push(`yağsız kütle ${n(lean)} kg`)
    if (index != null) parts.push(`FFMI ${n(index)}`)
    lines.push(`Son yağ ölçümü (${lastFat.date}): ${parts.join(', ')}`)
  }
  return lines.join('\n')
}

function bodySection({ body }: CoachData): string | undefined {
  if (body.length === 0) return undefined
  const fields: [keyof BodyEntry, (v: number) => string][] = [
    ['weight', (v) => `kilo ${n(v)} kg`],
    ['bodyFat', (v) => `yağ %${n(v)}`],
    ['waist', (v) => `bel ${n(v)} cm`],
    ['chest', (v) => `göğüs ${n(v)} cm`],
    ['arm', (v) => `kol ${n(v)} cm`],
    ['thigh', (v) => `bacak ${n(v)} cm`],
  ]
  const sorted = [...body].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-BODY_ENTRIES)
  const lines = [`## Vücut ölçüleri (eskiden yeniye, son ${sorted.length} kayıt)`]
  for (const b of sorted) {
    const values = fields
      .filter(([key]) => typeof b[key] === 'number')
      .map(([key, text]) => text(b[key] as number))
    const extra = [b.notes ? `not: ${b.notes}` : '', b.demo ? 'deneme verisi' : ''].filter(Boolean)
    lines.push(`- ${b.date}: ${[...values, ...extra].join(', ')}`)
  }
  return lines.join('\n')
}

function programSection({ workouts, program, settings, day, now }: CoachData): string | undefined {
  if (!program) return undefined
  const finished = workouts.filter((w) => w.finishedAt)
  const weeks = [...program.weeks].sort((a, b) => a.number - b.number)
  const lines = [
    '## Program',
    `${program.name}: ${weeks.length} hafta, haftada ${weeks[0]?.days.length ?? 0} gün (${weeks[0]?.days.map((d) => d.name).join(', ')}).`,
  ]
  const blocks = [...new Set(weeks.map((w) => w.block).filter(Boolean))]
  if (blocks.length > 0) {
    lines.push(
      `Bloklar: ${blocks.map((b) => `${b} (hafta ${weeks.filter((w) => w.block === b).map((w) => w.number).join(', ')})`).join('; ')}`,
    )
  }
  if (program.description) lines.push(program.description)
  const jump = settings?.programJump
  if (jump?.programId === program.id && jump.fromWeek < jump.weekNumber) {
    lines.push(
      `Kullanıcı ${jump.at.slice(0, 10)} tarihinde ${jump.fromWeek}. haftadan ${jump.weekNumber}. haftaya atladı (aradaki haftalar yapılmadı).`,
    )
  }

  const chosen = day && findDay(program, day) ? day : undefined
  const ref = chosen ?? nextDay(program, finished, jump)
  const found = ref ? findDay(program, ref) : undefined
  if (ref && found) {
    const nowIso = now.toISOString()
    lines.push('', `### ${chosen ? 'Seçilen antrenman' : 'Sıradaki antrenman'}: Hafta ${found.week.number} · ${found.day.name}${found.week.block ? ` (${found.week.block})` : ''}`)
    found.day.exercises.forEach((e, i) => {
      const parts = prescriptionParts(e)
      if (e.warmupSets) parts.push(`ısınma ${e.warmupSets} set`)
      lines.push(`${i + 1}. ${e.name}: ${parts.join(', ')}`)
      if (e.technique) lines.push(`   Son set tekniği: ${e.technique}${TECHNIQUES[e.technique] ? ` (${TECHNIQUES[e.technique]})` : ''}`)
      if (e.original) lines.push(`   Programdaki asıl hareket: ${e.original} (salonda yapılamadığı için değişti)`)
      if (e.substitutions?.length) lines.push(`   Alternatifler: ${e.substitutions.join(', ')}`)
      if (e.notes) lines.push(`   Not: ${e.notes}`)
      const previous = previousPerformance(finished, e.name, nowIso)
      if (previous) {
        lines.push(`   Son yapılış (${shortDay(previous.date)}): ${previous.sets.map(setText).join(', ')}`)
        const advice = progressionAdvice(e, e.name, previous)
        if (advice) lines.push(`   Uygulamanın önerisi: ${advice.text}`)
      } else {
        lines.push('   Daha önce kaydedilmemiş.')
      }
    })
    const days = flattenDays(program)
    const at = days.findIndex((d) => d.weekNumber === ref.weekNumber && d.dayIndex === ref.dayIndex)
    const upcoming = days
      .slice(at + 1, at + 5)
      .map((d) => findDay(program, d))
      .filter((f) => f != null)
      .map((f) => `Hafta ${f.week.number} · ${f.day.name}`)
    if (upcoming.length > 0) lines.push(`Ondan sonraki günler: ${upcoming.join('; ')}`)
  }
  return lines.join('\n')
}

function activeSection({ workouts }: CoachData): string | undefined {
  const active = workouts.find((w) => !w.finishedAt)
  if (!active) return undefined
  const d = new Date(active.startedAt)
  const lines = [`## Şu an süren antrenman (başlangıç ${pad(d.getHours())}:${pad(d.getMinutes())})`, workoutBlock(active)]
  return lines.join('\n')
}

function recentSection({ workouts }: CoachData): string {
  const finished = workouts
    .filter((w) => w.finishedAt)
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
  if (finished.length === 0) return '## Son antrenmanlar\nHenüz tamamlanmış antrenman yok.'
  const recent = finished.slice(0, RECENT_WORKOUTS)
  return [
    `## Son antrenmanlar (yeniden eskiye, toplam ${finished.length} antrenmanın son ${recent.length} tanesi)`,
    'Setler ağırlık(kg)×tekrar@RPE olarak yazıldı, ısınma setleri hariç. Barfiks ve dips gibi hareketlerde ağırlık, vücut ağırlığına eklenen kemer ağırlığıdır (0 = yalnızca vücut ağırlığı).',
    ...recent.map(workoutBlock),
  ].join('\n')
}

function historySection({ workouts }: CoachData): string | undefined {
  const finished = workouts.filter((w) => w.finishedAt)
  const names = loggedExerciseNames(finished)
  if (names.length === 0) return undefined
  const lines = [`## Hareket geçmişi (her hareketin son ${HISTORY_POINTS} yapılışı: en ağır set ve tahmini 1 tekrar max)`]
  for (const name of names) {
    const points = exerciseHistory(finished, name).slice(-HISTORY_POINTS)
    if (points.length > 0) lines.push(`- ${name}: ${points.map(pointText).join('; ')}`)
  }
  return lines.join('\n')
}

function weeklySection({ workouts, now }: CoachData): string | undefined {
  const weeks = weeklySummary(workouts, now, 8)
  if (weeks.every((w) => w.workouts === 0)) return undefined
  return [
    '## Haftalık özet (son 8 hafta, pazartesiden başlar, son satır bu hafta)',
    ...weeks.map((w) => `- ${w.start}: ${w.workouts} antrenman, ${w.sets} çalışma seti, ${formatNumber(w.volume, 0)} kg hacim`),
  ].join('\n')
}

function totalsText(t: { kcal: number; protein: number; carbs: number; fat: number }): string {
  return `${kcalText(t.kcal)}, protein ${n(t.protein)} g, karbonhidrat ${n(t.carbs)} g, yağ ${n(t.fat)} g`
}

function nutritionSection({ body, meals = [], settings, now }: CoachData): string {
  const today = isoDay(now)
  const targets = targetsOf(settings)
  const lines = [
    '## Beslenme',
    `Günlük hedef: ${totalsText(targets)}${settings?.targetsChangedAt ? ` (hedef ${settings.targetsChangedAt} tarihinde değişti)` : ''}.`,
    'Hedefi uygulamada kullanıcı belirliyor. Kalori ya da makro önerirken bu hedefe, kayıtlı öğünlere ve aşağıdaki kilo kuralına dayan; farklı bir şey önerirsen nedenini söyle. Öğünler fotoğraftan tahmin edildiği için değerler yaklaşıktır.',
  ]
  const creatine = creatineWindow(settings, today)
  if (creatine) {
    const days = dayNumber(today) - dayNumber(creatine.start) + 1
    lines.push(`Kreatin: ${creatine.start} tarihinde başladı (${days}. gün). İlk 1-2 haftada su tutma kiloyu 1-2 kg artırabilir.`)
  }
  lines.push(`Kilo kuralı (uygulamanın): ${ruleText(weightRule({ body, meals, settings, today }), targets)}`)
  const todays = meals.filter((m) => m.date === today).sort((a, b) => (a.at < b.at ? -1 : 1))
  lines.push(
    todays.length > 0
      ? `Bugün şu ana kadar (${todays.length} öğün: ${todays.map((m) => `${m.name} ${kcalText(mealTotals(m).kcal)}`).join('; ')}): ${totalsText(dayTotals(meals, today))}.`
      : 'Bugün henüz öğün kaydedilmedi.',
  )
  const days = [...new Set(meals.map((m) => m.date))].filter((d) => d < today && d >= addDays(today, -MEAL_DAYS)).sort().reverse()
  if (days.length > 0) {
    lines.push(`Önceki günler (kaydedilen öğünlerin toplamı; kaydı eksik günler olabilir):`)
    for (const d of days) lines.push(`- ${dayLabel(d)}: ${totalsText(dayTotals(meals, d))}`)
  } else if (todays.length === 0) {
    lines.push('Son günlerde öğün kaydı yok; ne yediği bilinmiyor.')
  }
  return lines.join('\n')
}

function gymSection(): string {
  return ['## Salon', `Var: ${GYM_EQUIPMENT.join(', ')}.`, GYM_MISSING].join('\n')
}

export function buildCoachContext(data: CoachData): string {
  const demo = data.workouts.some((w) => w.demo) || data.body.some((b) => b.demo) || !!data.meals?.some((m) => m.demo)
  const sections = [
    `Bugün: ${dayLabel(isoDay(data.now))}`,
    demo
      ? 'DİKKAT: Kayıtların bir kısmı ya da hepsi uygulamayı denemek için üretilmiş "deneme verisi"dir, gerçek antrenman değildir.'
      : undefined,
    profileSection(data),
    activeSection(data),
    programSection(data),
    recentSection(data),
    historySection(data),
    bodySection(data),
    nutritionSection(data),
    weeklySection(data),
    gymSection(),
  ]
  return sections.filter(Boolean).join('\n\n')
}
