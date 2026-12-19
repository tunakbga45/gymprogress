import { useState, type PointerEvent } from 'react'
import { formatNumber, formatShortDate, toDate } from '../lib/format'
import { nearestByDate } from '../lib/stats'

export interface ChartPoint {
  date: string
  value: number
}

interface Props {
  points: ChartPoint[]
  unit?: string
  label?: string
  /** Daha alçak grafik (açılış sayfası için). */
  compact?: boolean
  /**
   * Seçili tarih: grafikte buna en yakın nokta işaretlenir. onSelect ile
   * birlikte verilirse seçim dışarıdan yönetilir (iki grafik aynı günü gösterir).
   */
  selected?: string | null
  onSelect?: (date: string | null) => void
}

const W = 320
const PAD = { top: 22, right: 14, bottom: 22, left: 40 }

/** Bağımlılıksız, küçük bir SVG çizgi grafik. Parmakla dokununca ya da kaydırınca o günün değerini gösterir. */
export function LineChart({ points, unit = '', label, compact, selected, onSelect }: Props) {
  const [own, setOwn] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  if (points.length === 0) return <p className="muted">Henüz veri yok.</p>

  const H = compact ? 120 : 170
  const current = onSelect ? (selected ?? null) : own
  const choose = onSelect ?? setOwn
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
  const active = current ? nearestByDate(points, current) : -1
  const point = active >= 0 ? points[active] : undefined

  // Dokunulan yatay konuma en yakın nokta.
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const vx = ((e.clientX - rect.left) / rect.width) * W
    let best = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(times[i]) - vx) < Math.abs(x(times[best]) - vx)) best = i
    }
    if (points[best].date !== current) choose(points[best].date)
  }

  const px = point ? x(times[active]) : 0
  const py = point ? y(point.value) : 0
  const tagX = Math.min(Math.max(px, PAD.left + 22), W - PAD.right - 22)
  const tagY = py - 10 < 12 ? py + 18 : py - 10

  return (
    <figure className={`chart ${compact ? 'compact' : ''}`}>
      {label && (
        <figcaption>
          <span className="chart-label">{label}</span>
          {point ? (
            <>
              <strong>
                {formatNumber(point.value)} {unit}
              </strong>
              <span className="chart-date">{formatShortDate(point.date)}</span>
            </>
          ) : (
            <>
              <strong>
                {formatNumber(last.value)} {unit}
              </strong>
              {points.length > 1 && (
                <span className={change >= 0 ? 'up' : 'down'}>
                  {change >= 0 ? '+' : ''}
                  {formatNumber(change)} {unit}
                </span>
              )}
            </>
          )}
        </figcaption>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          setDragging(true)
          e.currentTarget.setPointerCapture?.(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => dragging && pick(e)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        {[max - (max - min) * 0.1, min + (max - min) * 0.1].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" className="axis">
              {formatNumber(v, digits)}
            </text>
          </g>
        ))}
        {point && <line x1={px} x2={px} y1={PAD.top - 8} y2={H - PAD.bottom} className="cursor" />}
        <path d={path} className="line" />
        {points.map((p, i) => (
          <circle key={i} cx={x(times[i])} cy={y(p.value)} r={i === active ? 5.5 : 3} className={i === active ? 'dot on' : 'dot'} />
        ))}
        {point && (
          <text x={tagX} y={tagY} textAnchor="middle" className="tag">
            {formatNumber(point.value)}
          </text>
        )}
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
