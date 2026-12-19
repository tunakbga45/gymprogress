import { useState } from 'react'
import { LineChart } from '../components/LineChart'
import { dayNumber, formatDate, formatNumber, formatShortDate } from '../lib/format'
import { creatineMarkers } from '../lib/nutrition'
import { exerciseHistory, loggedExerciseNames, nearestByDate } from '../lib/stats'
import type { BodyEntry, Settings, Workout } from '../types'

type Metric = 'e1rm' | 'topWeight' | 'volume' | 'maxReps'
const METRICS: Record<Metric, { label: string; unit: string }> = {
  e1rm: { label: 'Tahmini 1 tekrar max', unit: 'kg' },
  topWeight: { label: 'En ağır set', unit: 'kg' },
  volume: { label: 'Toplam hacim', unit: 'kg' },
  maxReps: { label: 'En çok tekrar', unit: 'tekrar' },
}

export function ProgressView({ workouts, body, settings }: { workouts: Workout[]; body: BodyEntry[]; settings?: Settings }) {
  const names = loggedExerciseNames(workouts)
  const [selected, setSelected] = useState<string | undefined>()
  const [metric, setMetric] = useState<Metric>('e1rm')
  // Seçili gün: tabloda bir satıra ya da grafikte bir noktaya dokununca iki grafikte de işaretlenir.
  const [day, setDay] = useState<string | null>(null)
  const exercise = selected && names.includes(selected) ? selected : names[0]
  const history = exercise ? exerciseHistory(workouts, exercise) : []
  const weights = body
    .filter((b) => b.weight != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((b) => ({ date: b.date, value: b.weight! }))
  const weighIn = day ? weights[nearestByDate(weights, day)] : undefined
  const sameDay = weighIn && day ? dayNumber(weighIn.date) === dayNumber(day) : false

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
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <LineChart
              label={METRICS[metric].label}
              unit={METRICS[metric].unit}
              points={history.map((h) => ({ date: h.date, value: h[metric] }))}
              selected={day}
              onSelect={setDay}
            />
            <p className="muted small-text">Bir tarihe dokun: o günkü kilon aşağıdaki grafikte görünür.</p>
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
                  <tr
                    key={h.workoutId}
                    className={`pick ${day === h.date ? 'selected' : ''}`}
                    onClick={() => setDay(day === h.date ? null : h.date)}
                  >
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
          <>
            <LineChart label="Kilo" unit="kg" points={weights} markers={creatineMarkers(settings)} selected={day} onSelect={setDay} />
            {day && weighIn && (
              <p className="weigh-in">
                <span>
                  {formatDate(day)}: <strong>{formatNumber(weighIn.value)} kg</strong>{' '}
                  <span className="muted">({sameDay ? 'aynı gün' : `${formatShortDate(weighIn.date)} tartısı`})</span>
                </span>
                <button type="button" className="ghost small" onClick={() => setDay(null)}>
                  Kapat
                </button>
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
