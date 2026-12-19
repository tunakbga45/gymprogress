import { useState, useSyncExternalStore } from 'react'
import { formatUsd, getApiKey } from '../lib/apiKey'
import type { DayRef } from '../lib/program'
import { getRun, openChatNext, stopRun, subscribeRun } from '../lib/runStore'
import type { Chat } from '../types'
import { Markdown } from './Markdown'

type GoTo = (tab: 'coach') => void

/** "Koça sor": bugünkü antrenman için Claude'dan kısa plan ister. Anahtar yoksa Koç kurulumuna götürür. */
export function AskCoachButton({ day, onGoTo }: { day: DayRef; onGoTo: GoTo }) {
  const run = useSyncExternalStore(subscribeRun, getRun)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string>()

  const ask = async () => {
    const key = getApiKey()
    if (!key) {
      onGoTo('coach')
      return
    }
    setStarting(true)
    setError(undefined)
    try {
      // Claude kütüphanesi yalnızca ilk soruda yüklenir.
      const { askTodayPlan } = await import('../lib/coachPlan')
      await askTodayPlan(key, day)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setStarting(false)
    }
  }

  return (
    <>
      <button type="button" className="small coach-ask" disabled={starting || run != null} onClick={ask}>
        💬 Koça sor
      </button>
      {error && <p className="error-text">{error}</p>}
    </>
  )
}

/** Koçun bugünkü planı. Antrenman sırasında katlanmış olarak gösterilir. */
export function CoachPlanCard({ plan, onGoTo, collapsed }: { plan: Chat; onGoTo?: GoTo; collapsed?: boolean }) {
  const run = useSyncExternalStore(subscribeRun, getRun)
  const [retrying, setRetrying] = useState(false)
  const streaming = run?.chatId === plan.id ? run : null
  const question = plan.entries[0]
  const answer = plan.entries.find((e) => e.role === 'assistant')
  const text = answer?.text ?? streaming?.text ?? ''

  const retry = async () => {
    const key = getApiKey()
    if (!key) return onGoTo?.('coach')
    setRetrying(true)
    try {
      const { retryPlan } = await import('../lib/coachPlan')
      await retryPlan(key, plan)
    } finally {
      setRetrying(false)
    }
  }

  const body = (
    <>
      {text ? (
        <div className="md">
          <Markdown text={text} />
        </div>
      ) : streaming ? (
        <p className="thinking muted">
          Claude düşünüyor<span className="dots" aria-hidden="true" />
        </p>
      ) : question?.error ? (
        <>
          <p className="error-text">{question.error}</p>
          <button type="button" className="small" disabled={retrying || run != null} onClick={retry}>
            Tekrar dene
          </button>
        </>
      ) : (
        <p className="muted">Cevap gelmedi.</p>
      )}
      <div className="row spread plan-actions">
        {streaming ? (
          <button type="button" className="small ghost" onClick={stopRun}>
            ■ Durdur
          </button>
        ) : (
          <span className="muted small-text">
            {answer?.cut ? 'Cevap yarıda kesildi. ' : ''}
            {answer?.costUsd != null ? `≈ ${formatUsd(answer.costUsd)}` : ''}
          </span>
        )}
        {onGoTo && (
          <button
            type="button"
            className="small"
            onClick={() => {
              openChatNext(plan.id)
              onGoTo('coach')
            }}
          >
            Koç’ta devam et
          </button>
        )}
      </div>
    </>
  )

  if (collapsed) {
    return (
      <details className="card coach-plan">
        <summary>
          <strong>💬 Koçun planı</strong>
        </summary>
        {body}
      </details>
    )
  }
  return (
    <section className="card coach-plan">
      <p className="eyebrow">Koçun planı</p>
      {body}
    </section>
  )
}
