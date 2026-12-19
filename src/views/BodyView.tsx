import { useState } from 'react'
import { db, newId, updateSettings } from '../db'
import { LineChart } from '../components/LineChart'
import { ffmi, leanMass } from '../lib/body'
import { formatDate, formatNumber, parseNumber, todayLocal } from '../lib/format'
import { creatineMarkers } from '../lib/nutrition'
import { BODY_FIELDS, type BodyEntry, type BodyField, type Settings } from '../types'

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

type ChartField = BodyField | 'lean' | 'ffmi'

export function BodyView({ body, settings }: { body: BodyEntry[]; settings?: Settings }) {
  const heightCm = settings?.heightCm
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [field, setField] = useState<ChartField>('weight')
  const [height, setHeight] = useState(heightCm ? String(heightCm) : '')
  const sorted = [...body].sort((a, b) => (a.date < b.date ? 1 : -1))
  const fields: { key: ChartField; label: string; unit: string }[] = [
    ...BODY_FIELDS,
    { key: 'lean', label: 'Yağsız kütle', unit: 'kg' },
    ...(heightCm ? [{ key: 'ffmi' as const, label: 'FFMI', unit: '' }] : []),
  ]
  const fieldInfo = fields.find((f) => f.key === field) ?? fields[0]
  const valueOf = (b: BodyEntry) =>
    fieldInfo.key === 'lean' ? leanMass(b) : fieldInfo.key === 'ffmi' ? ffmi(b, heightCm) : b[fieldInfo.key]
  const points = [...sorted]
    .reverse()
    .map((b) => ({ date: b.date, value: valueOf(b) }))
    .filter((p): p is { date: string; value: number } => p.value != null)

  const hasValue = BODY_FIELDS.some((f) => parseNumber(draft[f.key]) != null)
  // FFMI için kilo ve yağ oranı girilmiş en son kayıt.
  const latestFfmi = heightCm ? sorted.find((b) => ffmi(b, heightCm) != null) : undefined

  const saveHeight = (text: string) => {
    setHeight(text)
    const cm = parseNumber(text)
    if (cm == null && text.trim() === '') void updateSettings({ heightCm: undefined })
    else if (cm != null && cm >= 100 && cm <= 250) void updateSettings({ heightCm: cm })
  }

  const save = async () => {
    // Aynı güne ikinci kayıt girilirse eskisiyle birleştirilir.
    // Deneme kaydıyla birleştirilmez; yoksa deneme verisi silinince gerçek ölçü de giderdi.
    const existing = body.find((b) => b.date === draft.date && !b.demo)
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
          <select value={fieldInfo.key} onChange={(e) => setField(e.target.value as ChartField)} aria-label="Ölçü seç">
            {fields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <LineChart
          label={fieldInfo.label}
          unit={fieldInfo.unit}
          points={points}
          markers={field === 'weight' || field === 'lean' ? creatineMarkers(settings) : undefined}
        />
        {(field === 'lean' || field === 'ffmi') && (
          <p className="muted small-text">Yağsız kütle ve FFMI, aynı gün hem kilo hem yağ oranı girilen kayıtlardan hesaplanır.</p>
        )}
        <div className="height-row">
          <label className="height">
            Boy (cm)
            <input type="text" inputMode="decimal" value={height} onChange={(e) => saveHeight(e.target.value)} />
          </label>
          <div className="ffmi-box" aria-live="polite">
            {heightCm && latestFfmi ? (
              <>
                <span>FFMI</span>
                <strong>{formatNumber(ffmi(latestFfmi, heightCm)!)}</strong>
                <small>{formatDate(latestFfmi.date)} ölçüsüne göre</small>
              </>
            ) : heightCm ? (
              <small>FFMI için aynı gün kilo ve yağ oranı gir.</small>
            ) : (
              <small>Boyunu girince FFMI hesaplanır.</small>
            )}
          </div>
        </div>
        <p className="muted small-text">
          {heightCm
            ? `Boy kaydedildi: ${formatNumber(heightCm)} cm. FFMI, yağsız kütlenin boya göre değeri; gelişimini görmek için yukarıdaki listeden FFMI'yi seç.`
            : 'FFMI, yağsız kütlenin boya göre değeri. Kası yağdan ayırdığı için gelişimi kilodan daha iyi gösterir.'}
        </p>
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
