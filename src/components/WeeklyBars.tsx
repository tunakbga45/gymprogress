import { formatShortDate } from '../lib/format'
import type { WeekSummary } from '../lib/stats'

const W = 320
const H = 130
const PAD = { top: 18, right: 4, bottom: 22, left: 4 }

/** Haftalık çalışma seti sayısı; son çubuk bu hafta. */
export function WeeklyBars({ weeks }: { weeks: WeekSummary[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.sets))
  const slot = (W - PAD.left - PAD.right) / weeks.length
  const bar = slot * 0.62
  const inner = H - PAD.top - PAD.bottom
  return (
    <figure className="chart bars">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Haftalık çalışma seti sayısı">
        {weeks.map((w, i) => {
          const h = w.sets > 0 ? Math.max(3, (w.sets / max) * inner) : 0
          const x = PAD.left + i * slot + (slot - bar) / 2
          const y = H - PAD.bottom - h
          const now = i === weeks.length - 1
          return (
            <g key={w.start}>
              <line x1={x} x2={x + bar} y1={H - PAD.bottom} y2={H - PAD.bottom} className="grid" />
              {h > 0 && <rect x={x} y={y} width={bar} height={h} rx={3} className={now ? 'bar now' : 'bar'} />}
              <text x={x + bar / 2} y={y - 5} textAnchor="middle" className="axis value">
                {w.sets > 0 ? w.sets : ''}
              </text>
              <text x={x + bar / 2} y={H - 6} textAnchor="middle" className="axis">
                {formatShortDate(w.start)}
              </text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
