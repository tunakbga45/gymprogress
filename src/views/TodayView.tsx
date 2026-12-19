import { useState } from 'react'
import { db, newId } from '../db'
import { AskCoachButton, CoachPlanCard } from '../components/CoachPlan'
import { LineChart } from '../components/LineChart'
import { Prescription } from '../components/Prescription'
import { WeeklyBars } from '../components/WeeklyBars'
import { dayNumber, formatNumber, formatWeekday, toDate } from '../lib/format'
import { creatineMarkers } from '../lib/nutrition'
import { exerciseFromPrescription, findDay, nextDay, type DayRef } from '../lib/program'
import { progressionAdvice, type AdviceKind } from '../lib/progression'
import { exerciseHistory, nearestByDate, previousPerformance, weeklySummary } from '../lib/stats'
import { useTodayPlan } from '../lib/usePlan'
import type { BodyEntry, Program, Settings, Workout } from '../types'
import { WorkoutLogger } from './WorkoutLogger'

interface Props {
  workouts: Workout[]
  body: BodyEntry[]
  program?: Program
  settings?: Settings
  onGoTo: (tab: 'program' | 'body' | 'coach') => void
}

export function TodayView({ workouts, body, program, settings, onGoTo }: Props) {
  const active = workouts.find((w) => !w.finishedAt)
  const finished = workouts.filter((w) => w.finishedAt)

  if (active) return <WorkoutLogger key={active.id} initial={active} history={finished} />

  return <StartScreen finished={finished} body={body} program={program} settings={settings} onGoTo={onGoTo} />
}

const ARROWS: Record<AdviceKind, string> = { increase: '↑', keep: '→', decrease: '↓', rpe: '→' }

interface StartProps {
  finished: Workout[]
  body: BodyEntry[]
  program?: Program
  settings?: Settings
  onGoTo: Props['onGoTo']
}

function StartScreen({ finished, body, program, settings, onGoTo }: StartProps) {
  const suggested = program ? nextDay(program, finished, settings?.programJump) : undefined
  const [picked, setPicked] = useState<DayRef | undefined>()
  const [now] = useState(() => Date.now())
  const nowIso = new Date(now).toISOString()
  const ref = picked ?? suggested
  const found = program && ref ? findDay(program, ref) : undefined
  const plan = useTodayPlan(found ? ref : undefined)

  const start = async () => {
    const now = new Date().toISOString()
    const workout: Workout =
      program && found && ref
        ? {
            id: newId(),
            startedAt: now,
            title: `Hafta ${found.week.number} · ${found.day.name}`,
            programId: program.id,
            weekNumber: ref.weekNumber,
            dayIndex: ref.dayIndex,
            exercises: found.day.exercises.map((p) => exerciseFromPrescription(p, newId())),
          }
        : { id: newId(), startedAt: now, title: 'Serbest antrenman', exercises: [] }
    await db.workouts.put(workout)
  }

  const startEmpty = async () => {
    await db.workouts.put({ id: newId(), startedAt: new Date().toISOString(), title: 'Serbest antrenman', exercises: [] })
  }

  return (
    <div className="today">
      <p className="muted date-line">{formatWeekday(nowIso)}</p>

      {/* "Koça sor" düğmesi kartın üstünde; cevap da sayfanın başında görünsün. */}
      {plan && <CoachPlanCard plan={plan} onGoTo={onGoTo} />}

      {program && found && ref ? (
        <section className="card next">
          <div className="row spread card-head">
            <p className="eyebrow">{picked ? 'Seçilen gün' : 'Bugünkü antrenman'}</p>
            {!plan && <AskCoachButton day={ref} onGoTo={onGoTo} />}
          </div>
          <h2>
            Hafta {found.week.number} · {found.day.name}
          </h2>
          {found.week.block && <p className="muted">{found.week.block}</p>}
          <ol className="plan-list">
            {found.day.exercises.map((e) => {
              const advice = progressionAdvice(e, e.name, previousPerformance(finished, e.name, nowIso))
              return (
                <li key={e.id}>
                  <span>{e.name}</span>
                  <small>
                    <Prescription p={e} />
                  </small>
                  {advice && (
                    <span className={`advice-chip ${advice.kind}`}>
                      {ARROWS[advice.kind]} {advice.short}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
          <button type="button" className="primary wide" onClick={start}>
            Antrenmanı başlat
          </button>
          <DayPicker program={program} value={ref} onChange={setPicked} />
        </section>
      ) : (
        <section className="card">
          <h2>Program seçilmedi</h2>
          <p>Program sekmesinden bir program seç.</p>
          <button type="button" onClick={() => onGoTo('program')}>
            Programa git
          </button>
        </section>
      )}

      <button type="button" className="ghost wide" onClick={startEmpty}>
        Programsız serbest antrenman başlat
      </button>

      <BodyWeightCard body={body} settings={settings} onGoTo={onGoTo} />
      {found && <StrengthCard names={found.day.exercises.map((e) => e.name)} finished={finished} />}
      <WeeklyCard finished={finished} now={now} perWeek={program?.weeks[0]?.days.length} />
    </div>
  )
}

function BodyWeightCard({ body, settings, onGoTo }: { body: BodyEntry[]; settings?: Settings; onGoTo: Props['onGoTo'] }) {
  const weights = body
    .filter((b) => b.weight != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((b) => ({ date: b.date, value: b.weight! }))
  const last = weights[weights.length - 1]
  // Son tartıyı ~4 hafta önceki tartıyla karşılaştır.
  const fourWeeksAgo = last ? new Date(toDate(last.date).getTime() - 28 * 86_400_000).toISOString() : ''
  const base = last ? weights[nearestByDate(weights, fourWeeksAgo)] : undefined
  const days = last && base ? dayNumber(last.date) - dayNumber(base.date) : 0
  const change = last && base ? last.value - base.value : 0

  return (
    <section className="card">
      <h2>Vücut ağırlığı</h2>
      {weights.length === 0 ? (
        <>
          <p className="muted">Kilonu girdikçe gelişimin burada görünecek.</p>
          <button type="button" onClick={() => onGoTo('body')}>
            Ölçü gir
          </button>
        </>
      ) : (
        <>
          <LineChart label="Kilo" unit="kg" points={weights} markers={creatineMarkers(settings)} compact />
          {days > 0 && (
            <p className="trend">
              {days >= 21 && days <= 35 ? 'Son 4 haftada' : `Son ${days} günde`}{' '}
              <strong className={change >= 0 ? 'up' : 'down'}>
                {change >= 0 ? '+' : ''}
                {formatNumber(change)} kg
              </strong>
            </p>
          )}
        </>
      )}
    </section>
  )
}

function StrengthCard({ names, finished }: { names: string[]; finished: Workout[] }) {
  const charts = [...new Set(names)]
    .map((name) => ({ name, history: exerciseHistory(finished, name) }))
    .filter((c) => c.history.length > 0)
  return (
    <section className="card">
      <h2>Güç gelişimi</h2>
      <p className="muted small-text">Bugünkü hareketler, tahmini 1 tekrar max. Grafiğe dokunarak günleri gezebilirsin.</p>
      {charts.length === 0 ? (
        <p className="muted">Bu hareketleri kaydettikçe gelişimin burada görünecek.</p>
      ) : (
        charts.map(({ name, history }) => {
          // Ağırlıksız hareketlerde (barfiks, leg raise) tekrar sayısı izlenir.
          const bodyweight = history.every((h) => h.topWeight === 0)
          return (
            <LineChart
              key={name}
              label={name}
              unit={bodyweight ? 'tekrar' : 'kg'}
              points={history.map((h) => ({ date: h.date, value: bodyweight ? h.maxReps : h.e1rm }))}
              compact
            />
          )
        })
      )}
    </section>
  )
}

function WeeklyCard({ finished, now, perWeek }: { finished: Workout[]; now: number; perWeek?: number }) {
  const weeks = weeklySummary(finished, new Date(now), 8)
  const current = weeks[weeks.length - 1]
  return (
    <section className="card">
      <h2>Haftalık özet</h2>
      <div className="stat-row">
        <div className="stat">
          <strong>
            {current.workouts}
            {perWeek ? ` / ${perWeek}` : ''}
          </strong>
          <span>bu hafta antrenman</span>
        </div>
        <div className="stat">
          <strong>{current.sets}</strong>
          <span>çalışma seti</span>
        </div>
        <div className="stat">
          <strong>{formatNumber(current.volume, 0)}</strong>
          <span>kg hacim</span>
        </div>
      </div>
      <p className="muted small-text bars-title">Son 8 haftada haftalık set sayısı</p>
      <WeeklyBars weeks={weeks} />
    </section>
  )
}

function DayPicker({ program, value, onChange }: { program: Program; value: DayRef; onChange: (r: DayRef) => void }) {
  const weeks = [...program.weeks].sort((a, b) => a.number - b.number)
  const week = weeks.find((w) => w.number === value.weekNumber) ?? weeks[0]
  return (
    <details className="day-picker">
      <summary>Başka bir gün seç</summary>
      <div className="row">
        <label>
          Hafta
          <select
            value={week.number}
            onChange={(e) => onChange({ weekNumber: Number(e.target.value), dayIndex: 0 })}
          >
            {weeks.map((w) => (
              <option key={w.number} value={w.number}>
                {w.number}
                {w.block ? ` · ${w.block}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Gün
          <select
            value={value.dayIndex}
            onChange={(e) => onChange({ weekNumber: week.number, dayIndex: Number(e.target.value) })}
          >
            {week.days.map((d, i) => (
              <option key={d.id} value={i}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </details>
  )
}
