import { useEffect, useState } from 'react'
import { formatClock } from '../lib/format'

interface Props {
  /** Sayacın biteceği an (ms). */
  endsAt: number
  onAdd: (seconds: number) => void
  onClose: () => void
}

export function RestTimer({ endsAt, onAdd, onClose }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const remaining = Math.ceil((endsAt - now) / 1000)
  const finished = remaining <= 0

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (finished && 'vibrate' in navigator) navigator.vibrate?.([200, 100, 200])
  }, [finished])

  return (
    <div className={`rest-timer ${finished ? 'finished' : ''}`} role="timer" aria-live="polite">
      <span className="rest-label">{finished ? 'Dinlenme bitti' : 'Dinlenme'}</span>
      <span className="rest-clock">{formatClock(Math.max(0, remaining))}</span>
      <button type="button" className="ghost" onClick={() => onAdd(30)}>
        +30 sn
      </button>
      <button type="button" className="ghost" onClick={onClose} aria-label="Sayacı kapat">
        ✕
      </button>
    </div>
  )
}
