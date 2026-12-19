import { db } from '../db'
import { formatDate, formatDuration, formatNumber } from '../lib/format'
import type { Workout } from '../types'

export function HistoryView({ workouts }: { workouts: Workout[] }) {
  const finished = workouts.filter((w) => w.finishedAt).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))

  if (finished.length === 0) {
    return <p className="empty">Henüz tamamlanmış antrenman yok. İlk antrenmanını bitirince burada görünecek.</p>
  }

  const remove = async (w: Workout) => {
    if (confirm(`${formatDate(w.startedAt)} tarihli "${w.title}" silinsin mi?`)) await db.workouts.delete(w.id)
  }

  return (
    <ul className="history">
      {finished.map((w) => {
        const workSets = w.exercises.flatMap((e) => e.sets.filter((s) => !s.warmup))
        const volume = workSets.reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0)
        return (
          <li key={w.id} className="card">
            <details>
              <summary>
                <span className="history-title">{w.title}</span>
                <span className="muted">
                  {formatDate(w.startedAt)} · {formatDuration(w.startedAt, w.finishedAt!)} · {workSets.length} set ·{' '}
                  {formatNumber(volume, 0)} kg hacim
                </span>
              </summary>
              {w.exercises.map((e) => (
                <div key={e.id} className="history-exercise">
                  <strong>{e.name}</strong>
                  <span>
                    {e.sets
                      .map((s) => `${s.warmup ? '(ıs.) ' : ''}${formatNumber(s.weight ?? 0)}×${s.reps ?? 0}${s.rpe ? ` @${s.rpe}` : ''}`)
                      .join(', ')}
                  </span>
                  {e.notes && <em>{e.notes}</em>}
                </div>
              ))}
              {w.notes && <p className="muted">Not: {w.notes}</p>}
              <button type="button" className="danger ghost small" onClick={() => remove(w)}>
                Sil
              </button>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
