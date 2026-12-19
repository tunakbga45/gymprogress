import { prescriptionParts } from '../lib/program'
import type { ExercisePrescription } from '../types'

/** Hedef özeti; her parça kendi içinde satır atlamaz ("3-5 dk" bölünmez). */
export function Prescription({ p, className }: { p: ExercisePrescription; className?: string }) {
  return (
    <span className={`prescription ${className ?? ''}`}>
      {prescriptionParts(p).map((part, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          <span className="nowrap">{part}</span>
        </span>
      ))}
    </span>
  )
}
