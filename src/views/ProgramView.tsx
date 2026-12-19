import { useRef, useState } from 'react'
import { db, updateSettings } from '../db'
import { downloadJson, exportBackup, parseProgram, readJsonFile, restoreBackup } from '../lib/backup'
import { clearDemo, DEMO_WEEKS, loadDemo } from '../lib/demo'
import { todayLocal } from '../lib/format'
import { findDay, flattenDays, nextBlockStart, nextDay, pendingJump, type DayRef } from '../lib/program'
import { Prescription } from '../components/Prescription'
import type { Program, ProgramJump, Workout } from '../types'

interface Props {
  programs: Program[]
  activeId?: string
  hasDemo: boolean
  workouts: Workout[]
  jump?: ProgramJump
}

export function ProgramView({ programs, activeId, hasDemo, workouts, jump }: Props) {
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const programInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const active = programs.find((p) => p.id === activeId) ?? programs[0]

  const run = async (fn: () => Promise<string>) => {
    try {
      setMessage({ kind: 'ok', text: await fn() })
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    }
  }

  const importProgram = (file: File) =>
    run(async () => {
      const program = parseProgram(await readJsonFile(file))
      await db.programs.put(program)
      await updateSettings({ activeProgramId: program.id })
      const days = program.weeks.reduce((n, w) => n + w.days.length, 0)
      return `"${program.name}" eklendi: ${program.weeks.length} hafta, ${days} antrenman günü.`
    })

  const importBackup = (file: File) =>
    run(async () => {
      const data = await readJsonFile(file)
      if (!confirm('Yedek geri yüklensin mi? Bu cihazdaki tüm kayıtların yerine geçer.')) return 'Vazgeçildi.'
      await restoreBackup(data)
      return 'Yedek geri yüklendi.'
    })

  const removeProgram = (p: Program) =>
    run(async () => {
      if (!confirm(`"${p.name}" silinsin mi? Geçmiş antrenmanların silinmez.`)) return 'Vazgeçildi.'
      await db.programs.delete(p.id)
      if (p.id === activeId) await updateSettings({ activeProgramId: programs.find((x) => x.id !== p.id)?.id })
      return 'Program silindi.'
    })

  return (
    <div className="program">
      {message && (
        <p className={`notice ${message.kind}`} role="status">
          {message.text}
        </p>
      )}

      {programs.length > 0 && (
        <section className="card">
          <h2>Programlar</h2>
          <ul className="program-list">
            {programs.map((p) => (
              <li key={p.id} className={p.id === active?.id ? 'active' : ''}>
                <label>
                  <input
                    type="radio"
                    name="active-program"
                    checked={p.id === active?.id}
                    onChange={() => updateSettings({ activeProgramId: p.id })}
                  />
                  <span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.weeks.length} hafta · haftada {p.weeks[0]?.days.length ?? 0} gün
                    </small>
                  </span>
                </label>
                {!p.builtin && (
                  <button type="button" className="ghost small danger" onClick={() => removeProgram(p)}>
                    Sil
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {active && <BlockJumpCard program={active} workouts={workouts} jump={jump} />}

      {active && <ProgramDetail program={active} />}

      <section className="card">
        <h2>Başka program ekle</h2>
        <p className="muted">
          Başka bir programı JSON dosyası olarak içe aktarabilirsin. Biçim, depodaki README dosyasında anlatılıyor.
        </p>
        <div className="row">
          <button type="button" onClick={() => programInput.current?.click()}>
            JSON içe aktar
          </button>
        </div>
        <input
          ref={programInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importProgram(f)
            e.target.value = ''
          }}
        />
      </section>

      {active && (
        <section className="card">
          <h2>Deneme verisi</h2>
          <p className="muted">
            Uygulamayı dolu görmek için programın ilk {DEMO_WEEKS} haftasını rastgele ağırlıklarla ekler; vücut
            ölçüleri, haftada iki tartı ve her günün öğünleri de gelir. Senin kayıtlarına dokunmaz; tek dokunuşla geri
            silinir.
          </p>
          <div className="row">
            <button
              type="button"
              className={hasDemo ? '' : 'primary'}
              onClick={() =>
                run(async () => {
                  const n = await loadDemo(active)
                  return `Deneme verisi eklendi: ${n.workouts} antrenman, ${n.body} vücut ölçüsü, ${n.meals} öğün.`
                })
              }
            >
              {hasDemo ? 'Deneme verisini yenile' : 'Deneme verisi ekle'}
            </button>
            {hasDemo && (
              <button
                type="button"
                className="danger"
                onClick={() =>
                  run(async () => {
                    await clearDemo()
                    return 'Deneme verisi silindi.'
                  })
                }
              >
                Deneme verisini sil
              </button>
            )}
          </div>
        </section>
      )}

      <section className="card">
        <h2>Veri yedeği</h2>
        <p className="muted">
          Kayıtların yalnızca bu cihazda, tarayıcının deposunda duruyor. Telefon değiştirirsen ya da tarayıcı verisini
          silersen kaybolmasın diye ara sıra yedek indir.
        </p>
        <div className="row">
          <button
            type="button"
            className="primary"
            onClick={() =>
              run(async () => {
                downloadJson(`gymprogress-yedek-${todayLocal()}.json`, await exportBackup())
                return 'Yedek indirildi.'
              })
            }
          >
            Yedek indir
          </button>
          <button type="button" onClick={() => backupInput.current?.click()}>
            Yedekten geri yükle
          </button>
        </div>
        <input
          ref={backupInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importBackup(f)
            e.target.value = ''
          }}
        />
      </section>
    </div>
  )
}

/** Atlanacak günler: "Hafta 3 (kalan 2 gün), Hafta 4, Hafta 5". */
function skippedText(program: Program, from: DayRef, to: number): string {
  const parts: string[] = []
  for (let w = from.weekNumber; w < to; w++) {
    const days = program.weeks.find((x) => x.number === w)?.days.length ?? 0
    parts.push(w === from.weekNumber && from.dayIndex > 0 ? `Hafta ${w} (kalan ${days - from.dayIndex} gün)` : `Hafta ${w}`)
  }
  return parts.join(', ')
}

/** Hazırlık bloğunu kısaltma: sıradaki antrenmanı bir sonraki bloğun ilk gününe al. */
function BlockJumpCard({ program, workouts, jump }: { program: Program; workouts: Workout[]; jump?: ProgramJump }) {
  const finished = workouts.filter((w) => w.finishedAt)
  if (jump && pendingJump(program, finished, jump)) {
    const day = findDay(program, jump)
    return (
      <section className="card jump">
        <h2>Hazırlık bloğu kısaltıldı</h2>
        <p>
          Sıradaki antrenman: <strong>Hafta {jump.weekNumber} · {day?.day.name}</strong>
          {day?.week.block ? `, ${day.week.block}` : ''}. Atlanan:{' '}
          {skippedText(program, { weekNumber: jump.fromWeek, dayIndex: jump.fromDayIndex ?? 0 }, jump.weekNumber)}.
        </p>
        <p className="muted small-text">Bu antrenmanı bitirene kadar geri alabilirsin. Geçmiş kayıtların silinmedi.</p>
        <button type="button" onClick={() => updateSettings({ programJump: undefined })}>
          Geri al
        </button>
      </section>
    )
  }
  const current = nextDay(program, finished)
  const target = current ? nextBlockStart(program, current) : undefined
  if (!current || !target) return null
  const currentDay = findDay(program, current)
  const targetDay = findDay(program, target)
  const skipped = skippedText(program, current, target.weekNumber)
  const days = flattenDays(program)
  const skippedCount =
    days.findIndex((d) => d.weekNumber === target.weekNumber && d.dayIndex === target.dayIndex) -
    days.findIndex((d) => d.weekNumber === current.weekNumber && d.dayIndex === current.dayIndex)

  const jumpNow = () => {
    const ok = confirm(
      `Atlanacak: ${skipped}. Sıradaki antrenman Hafta ${target.weekNumber} · ${targetDay?.day.name} olacak. Geçmiş kayıtların silinmez. Devam edilsin mi?`,
    )
    if (!ok) return
    void updateSettings({
      programJump: {
        programId: program.id,
        weekNumber: target.weekNumber,
        dayIndex: target.dayIndex,
        fromWeek: current.weekNumber,
        fromDayIndex: current.dayIndex,
        at: new Date().toISOString(),
      },
    })
  }

  return (
    <section className="card jump">
      <h2>Hazırlık bloğunu kısalt</h2>
      <p>
        Sıradaki antrenman Hafta {current.weekNumber} · {currentDay?.day.name}
        {currentDay?.week.block ? `, ${currentDay.week.block}` : ''}. İstersen hazırlık bloğunun kalanını atlayıp
        doğrudan Hafta {target.weekNumber} ile devam edebilirsin{target.block ? ` (${target.block})` : ''}.
      </p>
      <p>
        Atlanacak: {skipped} ({skippedCount} antrenman).
      </p>
      <p className="muted small-text">
        Önerilen: ilk 3 haftayı bitir, RPE'lerin hâlâ hedefin çok altında kalıyorsa atla. Geçmiş kayıtların silinmez.
      </p>
      <button type="button" onClick={jumpNow}>
        {target.weekNumber}. haftaya atla
      </button>
    </section>
  )
}

function ProgramDetail({ program }: { program: Program }) {
  const weeks = [...program.weeks].sort((a, b) => a.number - b.number)
  const [weekNumber, setWeekNumber] = useState(weeks[0]?.number)
  const week = weeks.find((w) => w.number === weekNumber) ?? weeks[0]
  if (!week) return null

  return (
    <section className="card">
      <div className="row spread">
        <h2>{program.name}</h2>
        <select value={week.number} onChange={(e) => setWeekNumber(Number(e.target.value))} aria-label="Hafta seç">
          {weeks.map((w) => (
            <option key={w.number} value={w.number}>
              Hafta {w.number}
            </option>
          ))}
        </select>
      </div>
      {program.description && (
        <details className="program-notes">
          <summary>Program notları ve ısınma</summary>
          {program.description.split('\n').map((line) => (
            <p key={line} className="muted">
              {line}
            </p>
          ))}
        </details>
      )}
      {week.block && <p className="eyebrow">{week.block}</p>}
      {week.days.map((d) => (
        <details key={d.id} className="program-day">
          <summary>
            {d.name} <small>{d.exercises.length} egzersiz</small>
          </summary>
          <ol className="plan-list">
            {d.exercises.map((e) => (
              <li key={e.id}>
                <span>{e.name}</span>
                <small>
                  <Prescription p={e} />
                  {e.technique ? ` · son set: ${e.technique}` : ''}
                </small>
                {e.original && <small className="original">Programda: {e.original}</small>}
                {e.notes && <small className="muted">{e.notes}</small>}
              </li>
            ))}
          </ol>
        </details>
      ))}
    </section>
  )
}
