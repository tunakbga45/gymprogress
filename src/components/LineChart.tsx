import { formatNumber, formatShortDate, toDate } from '../lib/format'

export interface ChartPoint {
  date: string
  value: number
}

interface Props {
  points: ChartPoint[]
  unit?: string
  label?: string
}

const W = 320
const H = 160
const PAD = { top: 12, right: 12, bottom: 22, left: 40 }

/** Bağımlılıksız, küçük bir SVG çizgi grafik. */
export function LineChart({ points, unit = '', label }: Props) {
  if (points.length === 0) return <p className="muted">Henüz veri yok.</p>
  const values = points.map((p) => p.value)
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (min === max) {
    min -= 1
    max += 1
  }
  const span = max - min
  min -= span * 0.1
  max += span * 0.1
  // Aralık darsa eksen etiketleri aynı sayıya yuvarlanmasın.
  const digits = span < 5 ? 1 : 0
  const times = points.map((p) => toDate(p.date).getTime())
  const t0 = Math.min(...times)
  const t1 = Math.max(...times)
  const x = (t: number) => (t1 === t0 ? (PAD.left + W - PAD.right) / 2 : PAD.left + ((t - t0) / (t1 - t0)) * (W - PAD.left - PAD.right))
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * (H - PAD.top - PAD.bottom)
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(times[i]).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]
  const first = points[0]
  const change = last.value - first.value

  return (
    <figure className="chart">
      {label && (
        <figcaption>
          <span>{label}</span>
          <strong>
            {formatNumber(last.value)} {unit}
          </strong>
          {points.length > 1 && (
            <span className={change >= 0 ? 'up' : 'down'}>
              {change >= 0 ? '+' : ''}
              {formatNumber(change)} {unit}
            </span>
          )}
        </figcaption>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[max - (max - min) * 0.1, min + (max - min) * 0.1].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" className="axis">
              {formatNumber(v, digits)}
            </text>
          </g>
        ))}
        <path d={path} className="line" />
        {points.map((p, i) => (
          <circle key={i} cx={x(times[i])} cy={y(p.value)} r={3} className="dot" />
        ))}
        <text x={PAD.left} y={H - 6} className="axis">
          {formatShortDate(first.date)}
        </text>
        {points.length > 1 && (
          <text x={W - PAD.right} y={H - 6} textAnchor="end" className="axis">
            {formatShortDate(last.date)}
          </text>
        )}
      </svg>
    </figure>
  )
}
