import { useEffect, useRef, useState } from 'react'
import { formatClock } from '../lib/format'
import { beep } from '../lib/sound'

interface Props {
  /** Sayacın başladığı an (ms). */
  startedAt: number
  /** Dinlenme aralığının alt ucu (ms): "Hazırsan başla". endsAt'e eşitse bu aşama atlanır. */
  readyAt: number
  /** Dinlenme aralığının üst ucu (ms): sayaç biter. */
  endsAt: number
  onAdd: (seconds: number) => void
  onClose: () => void
}

type Phase = 'resting' | 'ready' | 'finished'

/** Uyarı zamanından bu kadar sonra fark edildiyse (ör. uygulama arka plandaydı) ses çalınmaz. */
const LATE_MS = 5000

function phaseAt(now: number, readyAt: number, endsAt: number): Phase {
  if (now >= endsAt) return 'finished'
  if (now >= readyAt) return 'ready'
  return 'resting'
}

const LABELS: Record<Phase, string> = {
  resting: 'Dinlenme',
  ready: 'Hazırsan başla',
  finished: 'Dinlenme bitti',
}

export function RestTimer({ startedAt, readyAt, endsAt, onAdd, onClose }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const phase = phaseAt(now, readyAt, endsAt)
  const finished = phase === 'finished'
  const remaining = Math.ceil((endsAt - now) / 1000)
  const readyIn = Math.ceil((readyAt - now) / 1000)
  const total = Math.max(1, endsAt - startedAt)
  const progress = Math.min(1, Math.max(0, (now - startedAt) / total))
  const tick = readyAt < endsAt ? (readyAt - startedAt) / total : undefined
  const previous = useRef<Phase>(phase)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])

  // Alt uca gelince bir bip, bitişte üç bip (Android'de titreşim de).
  useEffect(() => {
    const before = previous.current
    previous.current = phase
    if (phase === before) return
    if (phase === 'ready' && before === 'resting' && Date.now() - readyAt < LATE_MS) beep(1, 880)
    if (phase === 'finished' && Date.now() - endsAt < LATE_MS) {
      beep(3, 1046)
      navigator.vibrate?.([200, 100, 200])
    }
  }, [phase, readyAt, endsAt])

  // Dinlenme sürerken ekran kararmasın; kilitlenirse ses de çalmaz.
  useEffect(() => {
    if (finished) return
    return keepScreenOn()
  }, [finished])

  return (
    <div className={`rest-timer ${phase}`} role="timer" aria-live="polite">
      <span className="rest-label">
        {LABELS[phase]}
        {phase === 'resting' && tick != null && <small>hazır: {formatClock(readyIn)}</small>}
      </span>
      <span className="rest-clock">{formatClock(Math.max(0, remaining))}</span>
      <button type="button" className="ghost" onClick={() => onAdd(30)}>
        +30 sn
      </button>
      <button type="button" className="ghost" onClick={onClose} aria-label="Sayacı kapat">
        ✕
      </button>
      <span className="rest-bar" aria-hidden="true">
        <span className="rest-bar-fill" style={{ width: `${progress * 100}%` }} />
        {tick != null && <span className="rest-bar-tick" style={{ left: `${tick * 100}%` }} />}
      </span>
    </div>
  )
}

/** Ekranı açık tutar (Screen Wake Lock); dönen fonksiyon bırakır. Desteklenmiyorsa bir şey yapmaz. */
function keepScreenOn(): () => void {
  if (!('wakeLock' in navigator)) return () => {}
  let lock: WakeLockSentinel | undefined
  let stopped = false
  const acquire = async () => {
    if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
    try {
      const l = await navigator.wakeLock.request('screen')
      if (stopped) void l.release()
      else lock = l
    } catch {
      // Ör. pil tasarrufu modunda reddedilebilir; sayaç yine çalışır.
    }
  }
  // Uygulamadan çıkıp dönünce kilit düşer, yeniden alınır.
  const onVisible = () => void acquire()
  void acquire()
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    stopped = true
    document.removeEventListener('visibilitychange', onVisible)
    void lock?.release().catch(() => {})
  }
}
