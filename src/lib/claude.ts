import Anthropic from '@anthropic-ai/sdk'

export { deleteApiKey, formatUsd, getApiKey, maskKey, saveApiKey } from './apiKey'

// Claude bağlantısı. Uygulamanın sunucusu yok: istekler telefondan doğrudan
// Anthropic'e gider ve kullanıcının kendi API anahtarıyla yapılır. Anahtar
// yalnızca bu cihazda durur (bkz. apiKey.ts); koda, yedeğe ya da GitHub'a hiç
// girmez. Koç sohbeti ve yemek fotoğrafından kalori tahmini aynı katmanı kullanır.

export const MODEL = 'claude-haiku-5-5'
export const MODEL_NAME = 'Claude Haiku 5.5'

/**
 * Claude Haiku 5.5 fiyatları, 1 milyon token başına ABD doları. İki tarife var:
 * istemin (girdi + önbellek) toplamı 100 bin tokeni aşarsa pahalı olan geçerli.
 */
const PRICE = { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 }
const LONG_PRICE = { input: 0.5, cacheWrite: 0.625, cacheRead: 0.05, output: 2.5 }
const LONG_PROMPT = 100_000

function client(apiKey: string) {
  // Tarayıcıdan doğrudan istek için gerekli. Anahtar sayfanın kodunda değil,
  // kullanıcının kendi cihazında saklandığı için başkası göremez.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
}

/** Anahtarı ücretsiz bir istekle (model bilgisi) dener. Hata varsa fırlatır. */
export async function checkApiKey(apiKey: string): Promise<void> {
  await client(apiKey).models.retrieve(MODEL)
}

type Usage = Pick<Anthropic.Beta.BetaUsage, 'input_tokens' | 'output_tokens' | 'cache_creation_input_tokens' | 'cache_read_input_tokens'>

/** Bir cevabın tahmini maliyeti (ABD doları). */
export function costUsd(u: Usage): number {
  const write = u.cache_creation_input_tokens ?? 0
  const read = u.cache_read_input_tokens ?? 0
  const price = u.input_tokens + write + read > LONG_PROMPT ? LONG_PRICE : PRICE
  return (u.input_tokens * price.input + write * price.cacheWrite + read * price.cacheRead + u.output_tokens * price.output) / 1_000_000
}

/**
 * Önceki bir cevabı geri gönderirken: başka modele geçilen (fallback) bir
 * cevapta (Opus 5.5 döneminden kalmış olabilir), son geçiş noktasından önceki thinking blokları gönderilmez.
 * Geri kalan her şey, sıra dahil, olduğu gibi kalır.
 */
export function contentForReplay(content: Anthropic.Beta.BetaContentBlockParam[]): Anthropic.Beta.BetaContentBlockParam[] {
  const boundary = content.findLastIndex((b) => b.type === 'fallback')
  if (boundary <= 0) return content
  return content.filter((b, i) => i >= boundary || (b.type !== 'thinking' && b.type !== 'redacted_thinking'))
}

export interface AskOptions {
  apiKey: string
  system: string
  messages: Anthropic.Beta.BetaMessageParam[]
  /** Cevap metni geldikçe çağrılır (yalnızca yeni parça). */
  onText?: (delta: string) => void
  signal?: AbortSignal
}

export interface AskResult {
  /** Geri gönderilmek üzere saklanacak içerik (thinking blokları dahil). */
  content: Anthropic.Beta.BetaContentBlockParam[]
  text: string
  stopReason: Anthropic.Beta.BetaStopReason | null
  costUsd: number
}

/** Claude'a sorar ve cevabı akış halinde alır. */
export async function askClaude({ apiKey, system, messages, onText, signal }: AskOptions): Promise<AskResult> {
  const stream = client(apiKey).beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      // Haiku 5.5'te sunucu taraflı yedek model yok; reddedilen istek
      // stopReason 'refusal' ile döner ve ekranda gösterilir.
      // Sohbetin önceki kısmı (veriler dahil) önbelleğe alınır; ardışık
      // sorular çok daha ucuza gelir.
      cache_control: { type: 'ephemeral' },
      system,
      messages: messages.map((m) =>
        m.role === 'assistant' && Array.isArray(m.content) ? { ...m, content: contentForReplay(m.content) } : m,
      ),
    },
    { signal },
  )
  if (onText) stream.on('text', onText)
  const message = await stream.finalMessage()
  return {
    content: message.content as Anthropic.Beta.BetaContentBlockParam[],
    text: message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim(),
    stopReason: message.stop_reason,
    costUsd: costUsd(message.usage),
  }
}

export interface JsonOptions {
  apiKey: string
  system: string
  content: Anthropic.ContentBlockParam[]
  /** Cevabın uyacağı JSON şeması (tüm alanlar zorunlu, additionalProperties: false). */
  schema: Record<string, unknown>
  effort?: 'low' | 'medium' | 'high'
  signal?: AbortSignal
}

export interface JsonResult {
  /** Şemaya uyan cevap; Claude reddettiyse ya da cevap yarım kaldıysa null. */
  data: unknown
  stopReason: Anthropic.StopReason | null
  costUsd: number
}

/** Tek seferlik soru; cevap verilen JSON şemasına uygun gelir (structured outputs). */
export async function askJson({ apiKey, system, content, schema, effort = 'low', signal }: JsonOptions): Promise<JsonResult> {
  const message = await client(apiKey).messages.create(
    {
      model: MODEL,
      max_tokens: 8000,
      thinking: { type: 'adaptive' },
      output_config: { effort, format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content }],
    },
    { signal },
  )
  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
  let data: unknown = null
  // Ret ya da token sınırı yarım JSON bırakabilir; yalnızca tamamlanmış cevap okunur.
  if (message.stop_reason === 'end_turn') {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  return { data, stopReason: message.stop_reason, costUsd: costUsd(message.usage) }
}

export function isAbort(error: unknown): boolean {
  return error instanceof Anthropic.APIUserAbortError
}

/** SDK'nın hata metninin başındaki durum kodunu atar. */
function apiText(error: Error): string {
  return error.message.replace(/^\d{3}\s*/, '')
}

/** Hatayı kullanıcıya gösterilecek Türkçe cümleye çevirir. */
export function errorMessage(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return 'API anahtarı kabul edilmedi. Anahtar silinmiş, süresi dolmuş ya da yanlış kopyalanmış olabilir. Koç ayarlarından yeni anahtar gir.'
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return 'Bu anahtarın bu isteğe izni yok. Claude Console’da anahtarın ayarlarını kontrol et.'
  }
  if (error instanceof Anthropic.NotFoundError) {
    return `Model bulunamadı (${MODEL}). Uygulamanın güncellenmesi gerekiyor olabilir.`
  }
  if (error instanceof Anthropic.RateLimitError) {
    return 'Kullanım sınırına ulaşıldı. Biraz bekleyip tekrar dene. Sık oluyorsa Console’daki harcama sınırına ve bakiyene bak.'
  }
  if (error instanceof Anthropic.BadRequestError) {
    return `Claude isteği kabul etmedi: ${apiText(error)}. Bakiye bittiyse Claude Console’dan kredi yükle.`
  }
  if (error instanceof Anthropic.InternalServerError) {
    return 'Claude şu an çok yoğun ya da bir sorun yaşıyor. Biraz sonra tekrar dene.'
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return 'Claude’a ulaşılamadı. İnternet bağlantını kontrol et.'
  }
  if (error instanceof Anthropic.APIError) {
    return `Claude hata verdi (${error.status ?? '?'}): ${apiText(error)}`
  }
  return error instanceof Error ? error.message : String(error)
}
