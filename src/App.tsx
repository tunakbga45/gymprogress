import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useState } from 'react'
import { db } from './db'
import { ensureBuiltinPrograms } from './data/programs'
import { clearDemo } from './lib/demo'
import { BodyView } from './views/BodyView'
import { HistoryView } from './views/HistoryView'
import { ProgramView } from './views/ProgramView'
import { ProgressView } from './views/ProgressView'
import { TodayView } from './views/TodayView'

// Koç ve Beslenme ekranları Claude kütüphanesini de getirdiği için ayrı yüklenir; diğer sekmeler hızlı açılsın.
const CoachView = lazy(() => import('./views/CoachView').then((m) => ({ default: m.CoachView })))
const NutritionView = lazy(() => import('./views/NutritionView').then((m) => ({ default: m.NutritionView })))

const TABS = [
  { id: 'today', label: 'Antrenman', icon: '🏋️' },
  { id: 'history', label: 'Geçmiş', icon: '🗓️' },
  { id: 'progress', label: 'İlerleme', icon: '📈' },
  { id: 'body', label: 'Vücut', icon: '📏' },
  { id: 'nutrition', label: 'Beslenme', icon: '🍽️' },
  { id: 'program', label: 'Program', icon: '📋' },
  { id: 'coach', label: 'Koç', icon: '💬' },
] as const

type Tab = (typeof TABS)[number]['id']

function tabFromHash(): Tab {
  const id = window.location.hash.slice(1)
  return TABS.some((t) => t.id === id) ? (id as Tab) : 'today'
}

export default function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const workouts = useLiveQuery(() => db.workouts.toArray(), [])
  const body = useLiveQuery(() => db.body.toArray(), [])
  const programs = useLiveQuery(() => db.programs.toArray(), [])
  const settings = useLiveQuery(() => db.settings.get('settings'), [])

  useEffect(() => {
    void ensureBuiltinPrograms()
  }, [])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (t: Tab) => {
    window.location.hash = t
    setTab(t)
    window.scrollTo(0, 0)
  }

  const loading = !workouts || !body || !programs
  const program = programs?.find((p) => p.id === settings?.activeProgramId) ?? programs?.[0]
  const current = TABS.find((t) => t.id === tab)!
  const hasDemo = !!workouts?.some((w) => w.demo) || !!body?.some((b) => b.demo)

  return (
    <div className="app">
      <header className="top">
        <h1>{current.label}</h1>
        {hasDemo && (
          <p className="demo-banner">
            <span>Deneme verisi yüklü</span>
            <button
              type="button"
              className="ghost small"
              onClick={() => confirm('Deneme verisi silinsin mi? Senin kayıtların kalır.') && clearDemo()}
            >
              Sil
            </button>
          </p>
        )}
      </header>
      <main>
        {loading ? (
          <p className="muted">Yükleniyor…</p>
        ) : tab === 'today' ? (
          <TodayView workouts={workouts} body={body} program={program} settings={settings} onGoTo={go} />
        ) : tab === 'history' ? (
          <HistoryView workouts={workouts} />
        ) : tab === 'progress' ? (
          <ProgressView workouts={workouts} body={body} settings={settings} />
        ) : tab === 'body' ? (
          <BodyView body={body} settings={settings} />
        ) : tab === 'nutrition' ? (
          <Suspense fallback={<p className="muted">Yükleniyor…</p>}>
            <NutritionView body={body} settings={settings} onGoTo={go} />
          </Suspense>
        ) : tab === 'program' ? (
          <ProgramView programs={programs} activeId={program?.id} hasDemo={hasDemo} workouts={workouts} jump={settings?.programJump} />
        ) : (
          <Suspense fallback={<p className="muted">Yükleniyor…</p>}>
            <CoachView workouts={workouts} body={body} program={program} settings={settings} />
          </Suspense>
        )}
      </main>
      <nav className="tabs" aria-label="Bölümler">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === tab ? 'on' : ''}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => go(t.id)}
          >
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
