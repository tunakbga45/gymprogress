import { useEffect, useMemo, useRef, useState } from 'react'
import { db, newId } from '../db'
import { CoachPlanCard } from '../components/CoachPlan'
import { NumberInput } from '../components/NumberInput'
import { RestTimer } from '../components/RestTimer'
import { formatNumber } from '../lib/format'
import { TECHNIQUES } from '../data/gym'
import { emptySet, parseRestRange, roundToPlate, warmupPlan } from '../lib/program'
import { progressionAdvice } from '../lib/progression'
import { unlockAudio } from '../lib/sound'
import { loggedExerciseNames, previousPerformance } from '../lib/stats'
import { useTodayPlan } from '../lib/usePlan'
import { Prescription } from '../components/Prescription'
import type { LoggedExercise, LoggedSet, Workout } from '../types'

interface Props {
  initial: Workout
  history: Workout[]
}

/** Programsız eklenen hareketlerde dinlenme (saniye). */
const DEFAULT_REST = { min: 120, max: 120 }

/** Dinlenme sayacının anları (ms). */
interface Rest {
  startedAt: number
  readyAt: number
  endsAt: number
}

export function WorkoutLogger({ initial, history }: Props) {
  const [workout, setWorkout] = useState(initial)
  const [rest, setRest] = useState<Rest | null>(null)
  const [newExercise, setNewExercise] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const firstRender = useRef(true)
  const plan = useTodayPlan(
    workout.weekNumber != null && workout.dayIndex != null ? { weekNumber: workout.weekNumber, dayIndex: workout.dayIndex } : undefined,
  )

  // Her değişiklik anında cihaza yazılır; sayfa kapansa da kayıt kaybolmaz.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    void db.workouts.put(workout)
  }, [workout])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const knownNames = useMemo(() => loggedExerciseNames(history), [history])

  const updateExercise = (id: string, fn: (e: LoggedExercise) => LoggedExercise) =>
    setWorkout((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === id ? fn(e) : e)) }))

  const updateSet = (exId: string, index: number, patch: Partial<LoggedSet>) =>
    updateExercise(exId, (e) => ({ ...e, sets: e.sets.map((s, i) => (i === index ? { ...s, ...patch } : s)) }))

  const addExercise = () => {
    const name = newExercise.trim()
    if (!name) return
    setWorkout((w) => ({
      ...w,
      exercises: [...w.exercises, { id: newId(), name, sets: [emptySet(), emptySet(), emptySet()] }],
    }))
    setNewExercise('')
  }

  const finish = async () => {
    const exercises = workout.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.weight != null || s.reps != null) }))
      .filter((e) => e.sets.length > 0 || e.notes)
    if (exercises.length === 0 && !confirm('Hiç set girmedin. Antrenmanı yine de bitireyim mi?')) return
    await db.workouts.put({ ...workout, exercises, finishedAt: new Date().toISOString() })
  }

  const discard = async () => {
    if (!confirm('Bu antrenman silinsin mi? Girdiğin setler de silinir.')) return
    await db.workouts.delete(workout.id)
  }

  const elapsed = (now - new Date(workout.startedAt).getTime()) / 1000

  return (
    <div className="logger">
      <header className="logger-head">
        <div>
          <h2>{workout.title}</h2>
          <p className="muted">Süre: {Math.floor(elapsed / 60)} dk</p>
        </div>
        <button type="button" className="primary" onClick={finish}>
          Bitir
        </button>
      </header>

      {plan && <CoachPlanCard plan={plan} collapsed />}

      {workout.exercises.map((ex) => (
        <ExerciseCard
          key={ex.id}
          exercise={ex}
          previous={previousPerformance(history, ex.name, workout.startedAt)}
          onRename={(name) => updateExercise(ex.id, (e) => ({ ...e, name }))}
          onNotes={(notes) => updateExercise(ex.id, (e) => ({ ...e, notes }))}
          onSet={(i, patch) => updateSet(ex.id, i, patch)}
          onAddSet={() => updateExercise(ex.id, (e) => ({ ...e, sets: [...e.sets, emptySet()] }))}
          onRemoveSet={() => updateExercise(ex.id, (e) => ({ ...e, sets: e.sets.slice(0, -1) }))}
          onRemove={() => setWorkout((w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== ex.id) }))}
          onSetDone={() => {
            // Dokunuşun içinde: iPhone sesi ancak böyle açar.
            unlockAudio()
            // Sayaç aralığın üst ucuna kadar sayar, alt uçta "Hazırsan başla" der.
            const range = parseRestRange(ex.prescription?.rest) ?? DEFAULT_REST
            const startedAt = Date.now()
            setRest({ startedAt, readyAt: startedAt + range.min * 1000, endsAt: startedAt + range.max * 1000 })
          }}
        />
      ))}

      <section className="card add-exercise">
        <label htmlFor="new-ex">Egzersiz ekle</label>
        <div className="row">
          <input
            id="new-ex"
            list="known-exercises"
            placeholder="Egzersiz adı"
            value={newExercise}
            onChange={(e) => setNewExercise(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addExercise()}
          />
          <button type="button" onClick={addExercise}>
            Ekle
          </button>
        </div>
        <datalist id="known-exercises">
          {knownNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </section>

      <label className="card notes">
        Antrenman notu
        <textarea
          rows={2}
          value={workout.notes ?? ''}
          onChange={(e) => setWorkout((w) => ({ ...w, notes: e.target.value }))}
        />
      </label>

      <button type="button" className="danger ghost wide" onClick={discard}>
        Antrenmanı sil
      </button>

      {rest != null && (
        <RestTimer
          startedAt={rest.startedAt}
          readyAt={rest.readyAt}
          endsAt={rest.endsAt}
          onAdd={(s) => {
            unlockAudio()
            const now = Date.now()
            const add = s * 1000
            setRest((r) => {
              // Bitmişse şimdiden s saniyelik yeni bir sayaç kurulur.
              if (!r || r.endsAt <= now) return { startedAt: now, readyAt: now + add, endsAt: now + add }
              // Alt uca henüz gelinmediyse o da kayar.
              return { ...r, readyAt: r.readyAt > now ? r.readyAt + add : r.readyAt, endsAt: r.endsAt + add }
            })
          }}
          onClose={() => setRest(null)}
        />
      )}
    </div>
  )
}

interface CardProps {
  exercise: LoggedExercise
  previous?: ReturnType<typeof previousPerformance>
  onRename: (name: string) => void
  onNotes: (notes: string) => void
  onSet: (index: number, patch: Partial<LoggedSet>) => void
  onAddSet: () => void
  onRemoveSet: () => void
  onRemove: () => void
  onSetDone: () => void
}

const BODYWEIGHT_NAME = /pull-up|chin-up|\bdips?\b/i

function ExerciseCard({ exercise, previous, onRename, onNotes, onSet, onAddSet, onRemoveSet, onRemove, onSetDone }: CardProps) {
  const p = exercise.prescription
  const options = p ? [p.name, ...(p.substitutions ?? [])] : []
  // Çalışma setlerinin sıra numarası (ısınma setleri sayılmaz).
  const workNumbers = exercise.sets.map((s, i) =>
    s.warmup ? 0 : exercise.sets.slice(0, i + 1).filter((x) => !x.warmup).length,
  )
  const warmups = warmupPlan(exercise.sets.filter((s) => s.warmup).length)
  // Isınma ağırlığı, geçen seferki ilk çalışma setinden hesaplanır.
  const advice = p ? progressionAdvice(p, exercise.name, previous) : undefined
  // Artırma önerisi varsa gri ağırlık ipucu ve ✓ ile dolan değer önerilen ağırlıktır.
  const suggested = advice?.kind === 'increase' ? advice.target : undefined
  const workingRef =
    exercise.sets.find((s) => !s.warmup && s.weight != null)?.weight ?? suggested ?? previous?.sets[0]?.weight

  return (
    <section className="card exercise">
      <div className="exercise-head">
        <h3>{exercise.name}</h3>
        {!p && (
          <button type="button" className="ghost small" onClick={onRemove} aria-label={`${exercise.name} egzersizini kaldır`}>
            Kaldır
          </button>
        )}
      </div>
      {p && (
        <>
          <p className="target">
            <Prescription p={p} />
          </p>
          {p.original && <p className="original">Programda: {p.original} (salonda yok)</p>}
          {p.technique && (
            <details className="technique">
              <summary>
                <span className="badge">Son set: {p.technique}</span>
              </summary>
              <p>{TECHNIQUES[p.technique] ?? p.technique}</p>
            </details>
          )}
          {p.notes && (
            <details>
              <summary>Not</summary>
              <p>{p.notes}</p>
            </details>
          )}
          {options.length > 1 && (
            <label className="swap">
              Alternatif
              <select value={exercise.name} onChange={(e) => onRename(e.target.value)}>
                {options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {previous && (
        <p className="previous">
          Geçen sefer: {previous.sets.map((s) => `${formatNumber(s.weight)}×${s.reps}`).join(', ')}
        </p>
      )}
      {advice && <p className={`advice ${advice.kind}`}>{advice.text}</p>}
      {BODYWEIGHT_NAME.test(exercise.name) && (
        <p className="muted small-text">kg: kemere taktığın ek ağırlık. Ağırlıksız yaptıysan 0 yaz.</p>
      )}

      <div className="sets">
        <div className="set-row set-head" aria-hidden="true">
          <span>Set</span>
          <span>kg</span>
          <span>Tekrar</span>
          <span>RPE</span>
          <span />
        </div>
        {exercise.sets.map((s, i) => {
          const label = s.warmup ? 'Is.' : String(workNumbers[i])
          const last = s.warmup ? undefined : previous?.sets[workNumbers[i] - 1]
          const prev = last && suggested != null ? { ...last, weight: suggested } : last
          const plan = s.warmup ? warmups[i] : undefined
          const weightHint = prev
            ? formatNumber(prev.weight)
            : plan && workingRef
              ? formatNumber(roundToPlate((workingRef * plan.pct) / 100))
              : plan
                ? `%${plan.pct}`
                : ''
          return (
            <div key={i} className={`set-row ${s.done ? 'done' : ''} ${s.warmup ? 'warmup' : ''}`}>
              <span className="set-label" title={s.warmup ? 'Isınma seti' : undefined}>
                {label}
                {plan && <small>%{plan.pct}</small>}
              </span>
              <NumberInput
                label={`Set ${label} ağırlık`}
                value={s.weight}
                placeholder={weightHint}
                onChange={(weight) => onSet(i, { weight })}
              />
              <NumberInput
                label={`Set ${label} tekrar`}
                value={s.reps}
                placeholder={prev ? String(prev.reps) : (plan?.reps ?? '')}
                onChange={(reps) => onSet(i, { reps: reps == null ? null : Math.round(reps) })}
              />
              <NumberInput label={`Set ${label} RPE`} value={s.rpe} onChange={(rpe) => onSet(i, { rpe })} />
              <button
                type="button"
                className={`check ${s.done ? 'on' : ''}`}
                aria-label={`Set ${label} tamamlandı`}
                aria-pressed={s.done}
                onClick={() => {
                  const done = !s.done
                  // Boş bırakılan alanı gri önerilen değerle doldur (geçen seferki ya da artırılmış ağırlık).
                  const fill: Partial<LoggedSet> = {}
                  if (done && s.weight == null && prev) fill.weight = prev.weight
                  if (done && s.reps == null && prev) fill.reps = prev.reps
                  if (done && s.weight == null && plan && workingRef) {
                    fill.weight = roundToPlate((workingRef * plan.pct) / 100)
                  }
                  if (done && s.reps == null && plan) fill.reps = parseInt(plan.reps, 10)
                  onSet(i, { done, ...fill })
                  if (done && !s.warmup) onSetDone()
                }}
              >
                ✓
              </button>
            </div>
          )
        })}
      </div>
      <div className="row set-actions">
        <button type="button" className="ghost small" onClick={onAddSet}>
          + Set
        </button>
        {exercise.sets.length > 0 && (
          <button type="button" className="ghost small" onClick={onRemoveSet}>
            − Set
          </button>
        )}
      </div>
      <input
        className="exercise-notes"
        placeholder="Not (ör. koltuk ayarı 4)"
        value={exercise.notes ?? ''}
        onChange={(e) => onNotes(e.target.value)}
      />
    </section>
  )
}
