import { useState } from 'react'
import { db, newId, updateSettings } from '../db'
import { createSampleProgram } from '../data/sampleProgram'
import { formatDate, formatWeekday } from '../lib/format'
import { exerciseFromPrescription, findDay, nextDay, summarizePrescription, type DayRef } from '../lib/program'
import type { Program, Workout } from '../types'
import { WorkoutLogger } from './WorkoutLogger'

interface Props {
  workouts: Workout[]
  program?: Program
  onGoTo: (tab: 'program') => void
}

export function TodayView({ workouts, program, onGoTo }: Props) {
  const active = workouts.find((w) => !w.finishedAt)
  const finished = workouts.filter((w) => w.finishedAt)

  if (active) return <WorkoutLogger key={active.id} initial={active} history={finished} />

  return <StartScreen finished={finished} program={program} onGoTo={onGoTo} />
}

function StartScreen({ finished, program, onGoTo }: { finished: Workout[]; program?: Program; onGoTo: Props['onGoTo'] }) {
  const suggested = program ? nextDay(program, finished) : undefined
  const [picked, setPicked] = useState<DayRef | undefined>()
  const [now] = useState(() => Date.now())
  const ref = picked ?? suggested
  const found = program && ref ? findDay(program, ref) : undefined
  const last = [...finished].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0]
  const weekAgo = now - 7 * 24 * 3600 * 1000
  const thisWeek = finished.filter((w) => new Date(w.startedAt).getTime() > weekAgo).length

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

  const addSample = async () => {
    const p = createSampleProgram()
    await db.programs.put(p)
    await updateSettings({ activeProgramId: p.id })
  }

  return (
    <div className="today">
      <p className="muted date-line">{formatWeekday(new Date(now).toISOString())}</p>
      <div className="stat-row">
        <div className="stat">
          <strong>{thisWeek}</strong>
          <span>son 7 günde</span>
        </div>
        <div className="stat">
          <strong>{finished.length}</strong>
          <span>toplam antrenman</span>
        </div>
        <div className="stat">
          <strong>{last ? formatDate(last.startedAt) : '—'}</strong>
          <span>son antrenman</span>
        </div>
      </div>

      {program && found && ref ? (
        <section className="card next">
          <p className="eyebrow">
            {picked ? 'Seçilen gün' : 'Sıradaki antrenman'} · {program.name}
          </p>
          <h2>
            Hafta {found.week.number} · {found.day.name}
          </h2>
          {found.week.block && <p className="muted">{found.week.block}</p>}
          <ol className="plan-list">
            {found.day.exercises.map((e) => (
              <li key={e.id}>
                <span>{e.name}</span>
                <small>{summarizePrescription(e)}</small>
              </li>
            ))}
          </ol>
          <button type="button" className="primary wide" onClick={start}>
            Antrenmanı başlat
          </button>
          <DayPicker program={program} value={ref} onChange={setPicked} />
        </section>
      ) : (
        <section className="card">
          <h2>Program yok</h2>
          <p>
            Antrenmanlarını bir programa göre takip etmek için program ekle. Şimdilik örnek bir programla deneyebilir ya
            da programsız serbest antrenman kaydedebilirsin.
          </p>
          <div className="row">
            <button type="button" className="primary" onClick={addSample}>
              Örnek programı ekle
            </button>
            <button type="button" onClick={() => onGoTo('program')}>
              Program içe aktar
            </button>
          </div>
        </section>
      )}

      <button type="button" className="ghost wide" onClick={startEmpty}>
        Programsız serbest antrenman başlat
      </button>
    </div>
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
