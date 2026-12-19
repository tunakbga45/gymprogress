import { useState } from 'react'
import { LineChart } from '../components/LineChart'
import { formatDate, formatNumber } from '../lib/format'
import { exerciseHistory, loggedExerciseNames } from '../lib/stats'
import type { BodyEntry, Workout } from '../types'

type Metric = 'e1rm' | 'topWeight' | 'volume'
const METRICS: Record<Metric, string> = {
  e1rm: 'Tahmini 1 tekrar max',
  topWeight: 'En ağır set',
  volume: 'Toplam hacim',
}

export function ProgressView({ workouts, body }: { workouts: Workout[]; body: BodyEntry[] }) {
  const names = loggedExerciseNames(workouts)
  const [selected, setSelected] = useState<string | undefined>()
  const [metric, setMetric] = useState<Metric>('e1rm')
  const exercise = selected && names.includes(selected) ? selected : names[0]
  const history = exercise ? exerciseHistory(workouts, exercise) : []
  const weights = body
    .filter((b) => b.weight != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((b) => ({ date: b.date, value: b.weight! }))

  return (
    <div className="progress">
      <section className="card">
        <h2>Güç gelişimi</h2>
        {names.length === 0 ? (
          <p className="muted">Antrenman kaydettikçe her egzersizin gelişimi burada çıkacak.</p>
        ) : (
          <>
            <div className="row">
              <label className="grow">
                Egzersiz
                <select value={exercise} onChange={(e) => setSelected(e.target.value)}>
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="grow">
                Ölçü
                <select value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
                  {Object.entries(METRICS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <LineChart label={METRICS[metric]} unit="kg" points={history.map((h) => ({ date: h.date, value: h[metric] }))} />
            <table className="sessions">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Setler</th>
                  <th>1RM</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().slice(0, 10).map((h) => (
                  <tr key={h.workoutId}>
                    <td>{formatDate(h.date)}</td>
                    <td>{h.sets.map((s) => `${formatNumber(s.weight)}×${s.reps}`).join(', ')}</td>
                    <td>{formatNumber(h.e1rm, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>

      <section className="card">
        <h2>Vücut ağırlığı</h2>
        {weights.length === 0 ? (
          <p className="muted">Vücut sekmesinden kilonu girdikçe grafik oluşacak.</p>
        ) : (
          <LineChart label="Kilo" unit="kg" points={weights} />
        )}
      </section>
    </div>
  )
}
