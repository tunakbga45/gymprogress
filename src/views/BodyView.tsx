import { useState } from 'react'
import { db, newId } from '../db'
import { LineChart } from '../components/LineChart'
import { formatDate, formatNumber, parseNumber, todayLocal } from '../lib/format'
import { BODY_FIELDS, type BodyEntry, type BodyField } from '../types'

type Draft = Record<BodyField, string> & { date: string; notes: string }

const emptyDraft = (): Draft => ({
  date: todayLocal(),
  weight: '',
  bodyFat: '',
  waist: '',
  chest: '',
  arm: '',
  thigh: '',
  notes: '',
})

export function BodyView({ body }: { body: BodyEntry[] }) {
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [field, setField] = useState<BodyField>('weight')
  const sorted = [...body].sort((a, b) => (a.date < b.date ? 1 : -1))
  const fieldInfo = BODY_FIELDS.find((f) => f.key === field)!
  const points = [...sorted]
    .reverse()
    .filter((b) => b[field] != null)
    .map((b) => ({ date: b.date, value: b[field]! }))

  const hasValue = BODY_FIELDS.some((f) => parseNumber(draft[f.key]) != null)

  const save = async () => {
    // Aynı güne ikinci kayıt girilirse eskisiyle birleştirilir.
    const existing = body.find((b) => b.date === draft.date)
    const entry: BodyEntry = { ...(existing ?? { id: newId(), date: draft.date }) }
    for (const f of BODY_FIELDS) {
      const v = parseNumber(draft[f.key])
      if (v != null) entry[f.key] = v
    }
    if (draft.notes.trim()) entry.notes = draft.notes.trim()
    setDraft(emptyDraft())
    await db.body.put(entry)
  }

  return (
    <div className="body">
      <section className="card">
        <h2>Ölçü gir</h2>
        <div className="grid-form">
          <label className="span-2">
            Tarih
            <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          {BODY_FIELDS.map((f) => (
            <label key={f.key}>
              {f.label} ({f.unit})
              <input
                type="text"
                inputMode="decimal"
                value={draft[f.key]}
                onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
              />
            </label>
          ))}
          <label className="span-2">
            Not
            <input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </label>
        </div>
        <button type="button" className="primary wide" disabled={!hasValue} onClick={save}>
          Kaydet
        </button>
      </section>

      <section className="card">
        <div className="row spread">
          <h2>Gelişim</h2>
          <select value={field} onChange={(e) => setField(e.target.value as BodyField)} aria-label="Ölçü seç">
            {BODY_FIELDS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <LineChart label={fieldInfo.label} unit={fieldInfo.unit} points={points} />
      </section>

      {sorted.length > 0 && (
        <ul className="body-list">
          {sorted.map((b) => (
            <li key={b.id} className="card">
              <div className="row spread">
                <strong>{formatDate(b.date)}</strong>
                <button
                  type="button"
                  className="ghost small danger"
                  onClick={() => confirm('Bu ölçü kaydı silinsin mi?') && db.body.delete(b.id)}
                >
                  Sil
                </button>
              </div>
              <p>
                {BODY_FIELDS.filter((f) => b[f.key] != null)
                  .map((f) => `${f.label} ${formatNumber(b[f.key]!)} ${f.unit}`)
                  .join(' · ')}
              </p>
              {b.notes && <p className="muted">{b.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
