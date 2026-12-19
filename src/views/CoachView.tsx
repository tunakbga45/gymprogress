import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Markdown } from '../components/Markdown'
import { db, newId, updateSettings } from '../db'
import { MODEL_NAME, checkApiKey, deleteApiKey, errorMessage, formatUsd, getApiKey, maskKey, saveApiKey } from '../lib/claude'
import { SUGGESTIONS, chatTitle, userContent } from '../lib/coach'
import { getRun, runChat, setLastError, stopRun, subscribeRun } from '../lib/coachRun'
import { buildCoachContext } from '../lib/coachContext'
import { formatDate, todayLocal } from '../lib/format'
import { RULE_LOOKBACK, addDays } from '../lib/nutrition'
import { clearChatToOpen, peekChatToOpen } from '../lib/runStore'
import type { BodyEntry, Chat, ChatEntry, Program, Settings, Workout } from '../types'

interface Props {
  workouts: Workout[]
  body: BodyEntry[]
  program?: Program
  settings?: Settings
}

export function CoachView(props: Props) {
  const [apiKey, setApiKey] = useState(getApiKey)
  if (!apiKey) return <KeySetup onSaved={setApiKey} />
  return <CoachChat {...props} apiKey={apiKey} onKeyChange={setApiKey} />
}

function KeySetup({ onSaved, onCancel }: { onSaved: (key: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string>()

  const save = async () => {
    const key = value.trim()
    if (!key.startsWith('sk-ant-')) {
      setError('Bu bir Claude API anahtarına benzemiyor. Anahtar "sk-ant-" ile başlar.')
      return
    }
    setChecking(true)
    setError(undefined)
    try {
      await checkApiKey(key)
      saveApiKey(key)
      onSaved(key)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setChecking(false)
    }
  }

  return (
    <section className="card key-setup">
      <h2>Claude’u bağla</h2>
      <p>
        Koç, Claude yapay zekâsıyla çalışır ve kayıtlarına bakarak cevap verir. Bunun için kendi Claude API anahtarın
        gerekiyor.
      </p>
      <ol className="steps">
        <li>
          <a href="https://platform.claude.com/" target="_blank" rel="noreferrer">
            platform.claude.com
          </a>{' '}
          adresinde Claude Console hesabı aç ya da giriş yap. Bu, claude.ai aboneliğinden ayrıdır; kullandıkça ayrıca
          ödenir.
        </li>
        <li>Billing bölümünden kredi yükle. 5 $ ile başlayabilirsin.</li>
        <li>İstersen Limits bölümünden aylık harcama sınırı koy. Böylece hiçbir zaman sınırdan fazla ödemezsin.</li>
        <li>
          <a href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noreferrer">
            API keys
          </a>{' '}
          sayfasında <strong>Create key</strong> ile anahtar oluştur (ad olarak “Gymprogress” yazabilirsin) ve kopyala.
          Anahtar yalnızca bir kez gösterilir.
        </li>
        <li>Aşağıya yapıştırıp Kaydet’e bas.</li>
      </ol>
      <label>
        API anahtarı
        <input
          type="password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="sk-ant-…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <button type="button" className="primary" disabled={checking || value.trim() === ''} onClick={save}>
          {checking ? 'Kontrol ediliyor…' : 'Kaydet'}
        </button>
        {onCancel && (
          <button type="button" className="ghost" onClick={onCancel}>
            Vazgeç
          </button>
        )}
      </div>
      <p className="muted small-text">
        Anahtar yalnızca bu telefonda saklanır; yedek dosyasına ve GitHub’a girmez. Soru sorduğunda sorun ve kayıtların
        Claude’a (Anthropic) gönderilir. Bir soru genelde bir centin altında tutar; 5 $ ile yüzlerce soru sorabilirsin.
      </p>
    </section>
  )
}

interface ChatProps extends Props {
  apiKey: string
  onKeyChange: (key: string | undefined) => void
}

function CoachChat({ workouts, body, program, settings, apiKey, onKeyChange }: ChatProps) {
  const chats = useLiveQuery(() => db.chats.orderBy('updatedAt').reverse().toArray(), [])
  const meals = useLiveQuery(() => db.meals.where('date').aboveOrEqual(addDays(todayLocal(), -RULE_LOOKBACK)).toArray(), [])
  // undefined: en son sohbet, null: yeni (henüz kaydedilmemiş) sohbet.
  // Açılış ekranındaki "Koç'ta devam et" belli bir sohbeti açtırabilir.
  const [chatId, setChatId] = useState<string | null | undefined>(peekChatToOpen)
  useEffect(() => clearChatToOpen(), [])
  const [draft, setDraft] = useState('')
  const streaming = useSyncExternalStore(subscribeRun, getRun)
  const endRef = useRef<HTMLDivElement>(null)

  const chat = chatId === null ? undefined : chatId ? chats?.find((c) => c.id === chatId) : chats?.[0]
  const busy = streaming != null
  const entries = chat?.entries ?? []
  const lastRole = entries[entries.length - 1]?.role

  // Sohbet açılınca ve yeni soru gönderilince en alta kaydır.
  useEffect(() => {
    if (chat?.id) endRef.current?.scrollIntoView({ block: 'end' })
  }, [chat?.id])
  useEffect(() => {
    if (lastRole === 'user') endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [entries.length, lastRole])

  const send = async (question: string) => {
    const q = question.trim()
    if (!q || busy) return
    const now = new Date()
    const at = now.toISOString()
    const context = buildCoachContext({ workouts, body, program, settings, meals, now })
    const base: Chat = chat ?? { id: newId(), createdAt: at, updatedAt: at, title: chatTitle(q), entries: [] }
    const withData = context !== base.lastContext
    const entry: ChatEntry = {
      role: 'user',
      content: userContent(q, withData ? context : undefined),
      text: q,
      at,
      withData: withData || undefined,
    }
    const next: Chat = { ...base, entries: [...base.entries, entry], lastContext: context, updatedAt: at }
    await db.chats.put(next)
    setChatId(next.id)
    setDraft('')
    await runChat(apiKey, next)
  }

  const retry = async () => {
    if (!chat || busy) return
    const next = setLastError(chat, undefined)
    await db.chats.put(next)
    await runChat(apiKey, next)
  }

  const showStream = streaming && streaming.chatId === chat?.id
  const last = entries[entries.length - 1]
  const chatCost = entries.reduce((sum, e) => sum + (e.costUsd ?? 0), 0)

  return (
    <div className="coach">
      <div className="row spread">
        <p className="muted small-text coach-model">{MODEL_NAME}</p>
        {entries.length > 0 && (
          <button type="button" className="ghost small" disabled={busy} onClick={() => setChatId(null)}>
            + Yeni sohbet
          </button>
        )}
      </div>

      {entries.length === 0 && !showStream && (
        <section className="card coach-intro">
          <p>
            Antrenman kayıtlarına, vücut ölçülerine ve programına bakarak cevap veririm. Ne sormak istersin?
          </p>
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="small" disabled={busy} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="messages">
        {entries.map((e, i) =>
          e.role === 'user' ? (
            <div key={i} className="msg user">
              <div className="bubble">{e.text}</div>
              {e.withData && <p className="meta">📎 güncel kayıtlarınla gönderildi</p>}
              {e.error && (
                <div className="msg-error">
                  <p>{e.error}</p>
                  {e === last && !busy && (
                    <button type="button" className="small" onClick={retry}>
                      Tekrar dene
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div key={i} className="msg assistant">
              <div className="bubble">{e.text ? <Markdown text={e.text} /> : <p className="muted">(boş cevap)</p>}</div>
              <p className="meta">
                {e.cut ? 'Cevap yarıda kesildi · ' : ''}
                {e.costUsd != null ? `≈ ${formatUsd(e.costUsd)}` : ''}
              </p>
            </div>
          ),
        )}
        {showStream && (
          <div className="msg assistant">
            <div className="bubble">
              {streaming.text ? (
                <Markdown text={streaming.text} />
              ) : (
                <p className="thinking">
                  Claude düşünüyor<span className="dots" aria-hidden="true" />
                </p>
              )}
            </div>
            <button type="button" className="ghost small" onClick={stopRun}>
              ■ Durdur
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="composer card"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft)
        }}
      >
        <textarea
          rows={3}
          placeholder={entries.length > 0 ? 'Devam et…' : 'Koça sor…'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Mesaj"
        />
        <button type="submit" className="primary" disabled={busy || draft.trim() === ''}>
          Gönder
        </button>
      </form>
      {chatCost > 0 && <p className="muted small-text center">Bu sohbetin tahmini maliyeti: {formatUsd(chatCost)}</p>}

      <PastChats chats={chats ?? []} currentId={chat?.id} disabled={busy} onOpen={setChatId} />
      <CoachSettings
        settings={settings}
        apiKey={apiKey}
        onKeyChange={onKeyChange}
        context={() => buildCoachContext({ workouts, body, program, settings, meals, now: new Date() })}
        totalCost={(chats ?? []).reduce((sum, c) => sum + c.entries.reduce((s, e) => s + (e.costUsd ?? 0), 0), 0)}
      />
    </div>
  )
}

function PastChats({
  chats,
  currentId,
  disabled,
  onOpen,
}: {
  chats: Chat[]
  currentId?: string
  disabled: boolean
  onOpen: (id: string) => void
}) {
  const others = chats.filter((c) => c.id !== currentId)
  if (others.length === 0) return null
  return (
    <details className="card past-chats">
      <summary>
        <h2>Önceki sohbetler</h2>
        <span className="muted">{others.length}</span>
      </summary>
      <ul>
        {others.map((c) => (
          <li key={c.id}>
            <button type="button" className="ghost past-open" disabled={disabled} onClick={() => onOpen(c.id)}>
              <span>{c.title}</span>
              <small className="muted">{formatDate(c.updatedAt)}</small>
            </button>
            <button
              type="button"
              className="ghost small danger"
              aria-label="Sohbeti sil"
              onClick={() => confirm('Bu sohbet silinsin mi?') && db.chats.delete(c.id)}
            >
              Sil
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function CoachSettings({
  settings,
  apiKey,
  onKeyChange,
  context,
  totalCost,
}: {
  settings?: Settings
  apiKey: string
  onKeyChange: (key: string | undefined) => void
  context: () => string
  totalCost: number
}) {
  const [notes, setNotes] = useState(settings?.coachNotes ?? '')
  const [changing, setChanging] = useState(false)
  const [shown, setShown] = useState<string>()

  return (
    <details className="card coach-settings">
      <summary>
        <h2>Koç ayarları</h2>
      </summary>
      <div className="settings-body">
      <label>
        Kendinden bahset
        <textarea
          rows={3}
          placeholder="ör. 22 yaşındayım, hedefim yağlanmadan kas kazanmak. Sol omzum bazen ağrıyor."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (settings?.coachNotes ?? '') && updateSettings({ coachNotes: notes.trim() || undefined })}
        />
      </label>
      <p className="muted small-text">Koç her soruda bunu da görür. Yazdıktan sonra kutunun dışına dokununca kaydedilir.</p>

      <h3>API anahtarı</h3>
      {changing ? (
        <KeySetup
          onSaved={(key) => {
            setChanging(false)
            onKeyChange(key)
          }}
          onCancel={() => setChanging(false)}
        />
      ) : (
        <>
          <p>
            Kayıtlı: <code>{maskKey(apiKey)}</code>
          </p>
          <div className="row">
            <button type="button" className="small" onClick={() => setChanging(true)}>
              Anahtarı değiştir
            </button>
            <button
              type="button"
              className="small danger"
              onClick={() => {
                if (!confirm('API anahtarı bu telefondan silinsin mi? Sohbetler kalır.')) return
                deleteApiKey()
                onKeyChange(undefined)
              }}
            >
              Anahtarı sil
            </button>
          </div>
        </>
      )}

      <h3>Maliyet</h3>
      <p className="small-text">
        Bu telefondaki tüm sohbetlerin tahmini maliyeti: <strong>{formatUsd(totalCost)}</strong>. Gerçek harcamanı ve
        bakiyeni{' '}
        <a href="https://platform.claude.com/" target="_blank" rel="noreferrer">
          Claude Console
        </a>
        ’da görürsün. Aynı sohbette art arda sorulan sorular daha ucuzdur.
      </p>

      <h3>Gönderilen veriler</h3>
      <p className="muted small-text">Claude’a her yeni sohbette ve kayıtların değiştiğinde bu özet gönderilir.</p>
      <button type="button" className="small" onClick={() => setShown(shown ? undefined : context())}>
        {shown ? 'Gizle' : 'Özeti göster'}
      </button>
      {shown && <pre className="context-preview">{shown}</pre>}
      </div>
    </details>
  )
}
