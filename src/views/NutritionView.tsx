import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { NumberInput } from '../components/NumberInput'
import { db, newId, updateSettings } from '../db'
import { MODEL_NAME, errorMessage, formatUsd, getApiKey, isAbort } from '../lib/claude'
import { estimateMeal, type MealEstimate } from '../lib/food'
import { formatNumber, formatWeekday, todayLocal } from '../lib/format'
import { preparePhoto, type PreparedPhoto } from '../lib/image'
import {
  CARBS_STEP,
  DEFAULT_TARGETS,
  KCAL_STEP,
  RULE_LOOKBACK,
  addDays,
  kcalText,
  macroKcal,
  mealTotals,
  ruleText,
  sumItems,
  targetsOf,
  weightRule,
  type Totals,
} from '../lib/nutrition'
import type { BodyEntry, Meal, MealItem, NutritionTargets, Settings } from '../types'

interface Props {
  body: BodyEntry[]
  settings?: Settings
  onGoTo: (tab: 'coach') => void
}

const CONFIDENCE: Record<NonNullable<Meal['confidence']>, string> = { low: 'düşük', medium: 'orta', high: 'yüksek' }
const MACROS = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Karbonhidrat' },
  { key: 'fat', label: 'Yağ' },
] as const

const g = (v: number) => `${formatNumber(Math.round(v), 0)}\u00a0g`

export function NutritionView({ body, settings, onGoTo }: Props) {
  const today = todayLocal()
  const [date, setDate] = useState(today)
  const [draft, setDraft] = useState<Draft | null>(null)
  const meals = useLiveQuery(() => db.meals.where('date').equals(date).sortBy('at'), [date])
  const recent = useLiveQuery(() => db.meals.where('date').aboveOrEqual(addDays(today, -RULE_LOOKBACK)).toArray(), [today])
  const targets = targetsOf(settings)
  const totals = sumItems((meals ?? []).map(mealTotals))

  const edit = (d: Draft) => {
    setDraft(d)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="nutrition">
      <DateNav date={date} today={today} onChange={(d) => setDate(d)} />
      <TotalsCard totals={totals} targets={targets} />
      {date === today && recent && <RuleCard body={body} meals={recent} settings={settings} today={today} />}
      {draft ? (
        <MealEditor draft={draft} onChange={setDraft} onDone={() => setDraft(null)} />
      ) : (
        <AddMeal date={date} onDraft={edit} onGoTo={onGoTo} />
      )}
      <MealList meals={meals ?? []} onEdit={(m) => edit(draftFromMeal(m))} />
      <NutritionSettings settings={settings} today={today} />
    </div>
  )
}

function DateNav({ date, today, onChange }: { date: string; today: string; onChange: (d: string) => void }) {
  const label = date === today ? 'Bugün' : date === addDays(today, -1) ? 'Dün' : formatWeekday(date)
  return (
    <div className="date-nav">
      <button type="button" className="ghost small" aria-label="Önceki gün" onClick={() => onChange(addDays(date, -1))}>
        ◀
      </button>
      <strong>{label}</strong>
      <button
        type="button"
        className="ghost small"
        aria-label="Sonraki gün"
        disabled={date >= today}
        onClick={() => onChange(addDays(date, 1))}
      >
        ▶
      </button>
    </div>
  )
}

function Bar({ value, target }: { value: number; target: number }) {
  const pct = target > 0 ? (value / target) * 100 : 0
  return (
    <div className={`bar ${pct > 105 ? 'over' : ''}`} aria-hidden="true">
      <span style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  )
}

function TotalsCard({ totals, targets }: { totals: Totals; targets: NutritionTargets }) {
  const left = targets.kcal - totals.kcal
  return (
    <section className="card totals">
      <div className="row spread">
        <p className="kcal-big">
          <strong>{formatNumber(Math.round(totals.kcal), 0)}</strong> / {kcalText(targets.kcal)}
        </p>
        <span className={`muted small-text ${left < 0 ? 'over-text' : ''}`}>
          {left >= 0 ? `${kcalText(left)} kaldı` : `${kcalText(-left)} fazla`}
        </span>
      </div>
      <Bar value={totals.kcal} target={targets.kcal} />
      <div className="macro-rows">
        {MACROS.map((m) => (
          <div key={m.key} className="macro-row">
            <span>{m.label}</span>
            <span className="muted">
              {g(totals[m.key])} / {g(targets[m.key])}
            </span>
            <Bar value={totals[m.key]} target={targets[m.key]} />
          </div>
        ))}
      </div>
    </section>
  )
}

function RuleCard({ body, meals, settings, today }: { body: BodyEntry[]; meals: Meal[]; settings?: Settings; today: string }) {
  const targets = targetsOf(settings)
  const rule = weightRule({ body, meals, settings, today })
  // Hedef gerçek bir ayar; deneme verisine bakarak değiştirilmesin (deneme verisi silinince geri dönmez).
  const demo = body.some((b) => b.demo) || meals.some((m) => m.demo)
  return (
    <section className={`card rule ${rule.kind}`}>
      <p className="eyebrow">Kilo kuralı{demo ? ' · deneme verisi' : ''}</p>
      <p>{ruleText(rule, targets)}</p>
      {rule.kind === 'increase' && (
        <>
          <button
            type="button"
            className="primary small"
            disabled={demo}
            onClick={() => updateSettings({ nutritionTargets: rule.next, targetsChangedAt: today })}
          >
            Hedefi {kcalText(rule.next.kcal)} yap (karbonhidrat +{CARBS_STEP} g)
          </button>
          {demo && <p className="muted small-text">Deneme verisi yüklüyken düğme kapalı; gerçek hedefin değişmesin.</p>}
        </>
      )}
    </section>
  )
}

// ---------- Öğün ekleme ----------

interface DraftItem {
  key: string
  name: string
  amount: string
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
}

interface Draft {
  /** Düzenlenen öğün; yeni öğünde boş. */
  id?: string
  date: string
  at?: string
  name: string
  items: DraftItem[]
  photo?: string
  confidence?: Meal['confidence']
  note?: string
  costUsd?: number
}

const emptyItem = (): DraftItem => ({ key: newId(), name: '', amount: '', kcal: null, protein: null, carbs: null, fat: null })

const toDraftItem = (i: MealItem): DraftItem => ({ ...i, key: newId(), amount: i.amount ?? '' })

function draftFromMeal(m: Meal): Draft {
  return { ...m, items: m.items.map(toDraftItem) }
}

function draftFromEstimate(date: string, e: MealEstimate, photo?: string): Draft {
  return {
    date,
    name: e.name,
    items: e.items.map(toDraftItem),
    photo,
    confidence: e.confidence,
    note: e.note,
    costUsd: e.costUsd,
  }
}

function AddMeal({ date, onDraft, onGoTo }: { date: string; onDraft: (d: Draft) => void; onGoTo: Props['onGoTo'] }) {
  const [photo, setPhoto] = useState<PreparedPhoto>()
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'idle' | 'preparing' | 'estimating'>('idle')
  const [error, setError] = useState<string>()
  const controller = useRef<AbortController | null>(null)
  const hasKey = !!getApiKey()

  const pick = async (file: File | undefined) => {
    if (!file) return
    setStatus('preparing')
    setError(undefined)
    try {
      setPhoto(await preparePhoto(file))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setStatus('idle')
    }
  }

  const reset = () => {
    setPhoto(undefined)
    setDescription('')
    setError(undefined)
  }

  const estimate = async () => {
    const apiKey = getApiKey()
    if (!apiKey) return onGoTo('coach')
    const own = new AbortController()
    controller.current = own
    setStatus('estimating')
    setError(undefined)
    try {
      const result = await estimateMeal({ apiKey, photoBase64: photo?.base64, description, signal: own.signal })
      if (!result.isFood) {
        setError(`Yiyecek göremedim.${result.note ? ` ${result.note}` : ''}`)
      } else {
        onDraft(draftFromEstimate(date, result, photo?.thumb))
        reset()
      }
    } catch (e) {
      if (!isAbort(e)) setError(errorMessage(e))
    } finally {
      controller.current = null
      setStatus('idle')
    }
  }

  const busy = status !== 'idle'

  return (
    <section className="card add-meal">
      <h2>Öğün ekle</h2>
      {photo ? (
        <div className="photo-preview">
          <img src={photo.thumb} alt="Seçilen öğün fotoğrafı" />
          <button type="button" className="ghost small" disabled={busy} onClick={() => setPhoto(undefined)}>
            Fotoğrafı kaldır
          </button>
        </div>
      ) : (
        <label className={`photo-pick ${busy ? 'disabled' : ''}`}>
          📷 Fotoğraf çek ya da seç
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      )}
      <label>
        Açıklama (isteğe bağlı)
        <textarea
          rows={2}
          value={description}
          disabled={busy}
          placeholder="ör. 200 g tavuk, 1 tabak pilav, yarısını yedim"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      {status === 'preparing' && <p className="muted">Fotoğraf hazırlanıyor…</p>}
      {status === 'estimating' ? (
        <div className="row spread">
          <p className="thinking muted">
            Claude tahmin ediyor<span className="dots" aria-hidden="true" />
          </p>
          <button type="button" className="ghost small" onClick={() => controller.current?.abort()}>
            İptal
          </button>
        </div>
      ) : (
        <div className="row">
          <button
            type="button"
            className="primary"
            disabled={busy || (!photo && description.trim() === '')}
            onClick={estimate}
          >
            Claude ile tahmin et
          </button>
          <button type="button" disabled={busy} onClick={() => onDraft({ date, name: description.trim(), items: [emptyItem()], photo: photo?.thumb })}>
            Elle gir
          </button>
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
      {hasKey ? (
        <p className="muted small-text">
          {MODEL_NAME} fotoğraftan yiyecekleri ve miktarları tahmin eder; sonra düzeltebilirsin. Fotoğraf başına yaklaşık 0,1 cent.
        </p>
      ) : (
        <p className="muted small-text">
          Fotoğraftan tahmin için Claude API anahtarı gerekiyor. Koç sekmesinde bir kez girmen yeterli.{' '}
          <button type="button" className="link" onClick={() => onGoTo('coach')}>
            Koç sekmesine git
          </button>
        </p>
      )}
    </section>
  )
}

function MealEditor({ draft, onChange, onDone }: { draft: Draft; onChange: (d: Draft) => void; onDone: () => void }) {
  const items = draft.items
  const filled = items.filter((i) => i.name.trim() !== '' || i.kcal != null)
  const totals = sumItems(filled.map((i) => ({ kcal: i.kcal ?? 0, protein: i.protein ?? 0, carbs: i.carbs ?? 0, fat: i.fat ?? 0 })))
  const setItem = (key: string, patch: Partial<DraftItem>) =>
    onChange({ ...draft, items: items.map((i) => (i.key === key ? { ...i, ...patch } : i)) })

  const save = async () => {
    const mealItems: MealItem[] = filled.map((i) => ({
      name: i.name.trim() || 'Yiyecek',
      amount: i.amount.trim() || undefined,
      kcal: Math.max(0, i.kcal ?? 0),
      protein: Math.max(0, i.protein ?? 0),
      carbs: Math.max(0, i.carbs ?? 0),
      fat: Math.max(0, i.fat ?? 0),
    }))
    const now = new Date().toISOString()
    const meal: Meal = {
      id: draft.id ?? newId(),
      date: draft.date,
      at: draft.at ?? (draft.date === todayLocal() ? now : new Date(`${draft.date}T12:00:00`).toISOString()),
      name: draft.name.trim() || mealItems.map((i) => i.name).join(', ') || 'Öğün',
      items: mealItems,
      photo: draft.photo,
      confidence: draft.confidence,
      note: draft.note,
      costUsd: draft.costUsd,
    }
    await db.meals.put(meal)
    onDone()
  }

  return (
    <section className="card meal-editor">
      <div className="editor-head">
        {draft.photo && <img src={draft.photo} alt="" />}
        <label className="grow-label">
          Öğün adı
          <input value={draft.name} placeholder="ör. Kahvaltı" onChange={(e) => onChange({ ...draft, name: e.target.value })} />
        </label>
      </div>
      {draft.confidence && (
        <p className="muted small-text">
          Claude’un tahmini · güven: {CONFIDENCE[draft.confidence]}
          {draft.costUsd != null ? ` · ≈ ${formatUsd(draft.costUsd)}` : ''}
          {draft.note ? `. ${draft.note}` : ''}
        </p>
      )}
      {items.map((i) => (
        <div key={i.key} className="item-edit">
          <div className="item-names">
            <input aria-label="Yiyecek" placeholder="Yiyecek" value={i.name} onChange={(e) => setItem(i.key, { name: e.target.value })} />
            <input aria-label="Miktar" placeholder="Miktar" value={i.amount} onChange={(e) => setItem(i.key, { amount: e.target.value })} />
            <button
              type="button"
              className="ghost small"
              aria-label="Yiyeceği çıkar"
              onClick={() => onChange({ ...draft, items: items.filter((x) => x.key !== i.key) })}
            >
              ✕
            </button>
          </div>
          <div className="item-macros">
            <label>
              kcal
              <NumberInput label="Kalori" value={i.kcal} onChange={(v) => setItem(i.key, { kcal: v })} />
            </label>
            <label>
              Protein
              <NumberInput label="Protein, gram" value={i.protein} onChange={(v) => setItem(i.key, { protein: v })} />
            </label>
            <label>
              Karb.
              <NumberInput label="Karbonhidrat, gram" value={i.carbs} onChange={(v) => setItem(i.key, { carbs: v })} />
            </label>
            <label>
              Yağ
              <NumberInput label="Yağ, gram" value={i.fat} onChange={(v) => setItem(i.key, { fat: v })} />
            </label>
          </div>
        </div>
      ))}
      <button type="button" className="ghost small" onClick={() => onChange({ ...draft, items: [...items, emptyItem()] })}>
        + Yiyecek ekle
      </button>
      <p className="editor-total">
        Toplam: <strong>{kcalText(totals.kcal)}</strong> · protein {g(totals.protein)} · karb. {g(totals.carbs)} · yağ {g(totals.fat)}
      </p>
      <div className="row">
        <button type="button" className="primary" disabled={filled.length === 0} onClick={save}>
          Kaydet
        </button>
        <button type="button" className="ghost" onClick={onDone}>
          Vazgeç
        </button>
      </div>
    </section>
  )
}

function MealList({ meals, onEdit }: { meals: Meal[]; onEdit: (m: Meal) => void }) {
  const [open, setOpen] = useState<string>()
  return (
    <section className="card">
      <h2>Öğünler</h2>
      {meals.length === 0 ? (
        <p className="muted">Bu gün için kayıtlı öğün yok.</p>
      ) : (
        <ul className="meal-list">
          {meals.map((m) => {
            const t = mealTotals(m)
            const time = new Date(m.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
            return (
              <li key={m.id}>
                <button type="button" className="meal-row" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? undefined : m.id)}>
                  {m.photo ? <img src={m.photo} alt="" /> : <span className="meal-icon">🍽️</span>}
                  <span className="meal-text">
                    <strong>{m.name}</strong>
                    <small>
                      {time} · P {g(t.protein)} · K {g(t.carbs)} · Y {g(t.fat)}
                    </small>
                  </span>
                  <span className="meal-kcal">{formatNumber(Math.round(t.kcal), 0)}</span>
                </button>
                {open === m.id && (
                  <div className="meal-detail">
                    <ul>
                      {m.items.map((i, n) => (
                        <li key={n}>
                          {i.name}
                          {i.amount ? <span className="muted"> · {i.amount}</span> : null} · {kcalText(i.kcal)}
                        </li>
                      ))}
                    </ul>
                    {m.note && <p className="muted small-text">{m.note}</p>}
                    <div className="row">
                      <button type="button" className="small" onClick={() => onEdit(m)}>
                        Düzenle
                      </button>
                      <button
                        type="button"
                        className="small ghost danger"
                        onClick={() => confirm('Bu öğün silinsin mi?') && db.meals.delete(m.id)}
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// ---------- Ayarlar ----------

function NutritionSettings({ settings, today }: { settings?: Settings; today: string }) {
  const saved = targetsOf(settings)
  const [form, setForm] = useState<Record<keyof NutritionTargets, number | null>>(saved)
  const [lastSaved, setLastSaved] = useState(saved)
  // Hedef başka yerden değişince (ör. kilo kuralındaki düğme) formu eşitle.
  if (JSON.stringify(saved) !== JSON.stringify(lastSaved)) {
    setLastSaved(saved)
    setForm(saved)
  }
  const valid = Object.values(form).every((v) => v != null && v > 0)
  const changed = (Object.keys(form) as (keyof NutritionTargets)[]).some((k) => form[k] !== saved[k])
  const computed = valid ? macroKcal({ protein: form.protein!, carbs: form.carbs!, fat: form.fat! }) : undefined

  const save = () => {
    if (!valid) return
    const next = { kcal: form.kcal!, protein: form.protein!, carbs: form.carbs!, fat: form.fat! }
    void updateSettings({
      nutritionTargets: next,
      // Kalori değişince kilo kuralı yeni hedefle baştan sayar.
      ...(next.kcal !== saved.kcal ? { targetsChangedAt: today } : {}),
    })
  }

  return (
    <details className="card nutrition-settings">
      <summary>
        <strong>Hedefler ve kreatin</strong>
      </summary>
      <div className="settings-body">
        <div className="target-grid">
          <label>
            Kalori (kcal)
            <NumberInput label="Günlük kalori hedefi" value={form.kcal} onChange={(v) => setForm({ ...form, kcal: v })} />
          </label>
          <label>
            Protein (g)
            <NumberInput label="Günlük protein hedefi" value={form.protein} onChange={(v) => setForm({ ...form, protein: v })} />
          </label>
          <label>
            Karbonhidrat (g)
            <NumberInput label="Günlük karbonhidrat hedefi" value={form.carbs} onChange={(v) => setForm({ ...form, carbs: v })} />
          </label>
          <label>
            Yağ (g)
            <NumberInput label="Günlük yağ hedefi" value={form.fat} onChange={(v) => setForm({ ...form, fat: v })} />
          </label>
        </div>
        {computed != null && <p className="muted small-text">Makrolardan hesaplanan: {kcalText(computed)}</p>}
        <div className="row">
          <button type="button" className="primary small" disabled={!valid || !changed} onClick={save}>
            Hedefleri kaydet
          </button>
          <button type="button" className="ghost small" onClick={() => setForm(DEFAULT_TARGETS)}>
            Başlangıç hedefine dön
          </button>
        </div>
        <p className="muted small-text">
          Kilo kuralı: 2 hafta boyunca haftada {formatNumber(0.25, 2)} kg’dan az alırsan günlük kaloriyi {KCAL_STEP} artır. Uygulama
          bunu tartılarından hesaplar ve öneriyi bu sayfanın üstünde gösterir.
        </p>

        <h3>Kreatin</h3>
        <p className="muted small-text">
          Başladığın gün kilo grafiklerinde işaretlenir. Yükleme döneminde su tutma kiloyu 1-2 kg artırabileceği için kilo kuralı ilk 2
          hafta bekler.
        </p>
        <div className="row creatine-row">
          <label>
            Başlangıç
            <input
              type="date"
              max={today}
              value={settings?.creatineStart ?? ''}
              onChange={(e) => updateSettings({ creatineStart: e.target.value || undefined })}
            />
          </label>
          {settings?.creatineStart ? (
            <button type="button" className="ghost small" onClick={() => updateSettings({ creatineStart: undefined })}>
              Kaldır
            </button>
          ) : (
            <button type="button" className="small" onClick={() => updateSettings({ creatineStart: today })}>
              Bugün başladım
            </button>
          )}
        </div>
      </div>
    </details>
  )
}
