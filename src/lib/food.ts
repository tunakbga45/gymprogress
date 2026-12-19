import type Anthropic from '@anthropic-ai/sdk'
import type { Meal, MealItem } from '../types'
import { askJson } from './claude'

// Öğün fotoğrafından (ve/veya yazılan açıklamadan) kalori ve makro tahmini.
// Claude cevabı aşağıdaki JSON şemasıyla verir; toplamlar uygulamada hesaplanır.

const FOOD_SYSTEM = `Sen bir beslenme uzmanısın ve bir kalori takip uygulamasının içinde çalışıyorsun. Kullanıcı bir öğünün fotoğrafını, kısa bir açıklamasını ya da ikisini birden gönderiyor. Öğündeki her yiyeceği ve içeceği ayrı kalem olarak yaz, miktarını tahmin et ve her kalem için kalori (kcal) ile protein, karbonhidrat ve yağ (gram) değerlerini ver.

- Miktarı tabak, kaşık, bardak, el gibi görünen nesnelere göre tahmin et. Açıklamada miktar, gramaj ya da marka yazıyorsa onu esas al; açıklama fotoğrafla çelişirse açıklamaya güven.
- Türk mutfağını iyi bil (pilav, bulgur, mercimek çorbası, kuru fasulye, lahmacun, döner, köfte, menemen, simit, börek, ayran vb.) ve Türkiye'deki tipik porsiyonları kullan.
- Pişirme yağı, tereyağı, sos ve şeker gibi görünmeyen kalorileri makul ölçüde hesaba kat.
- Kalori ve makroları tam sayıya yuvarla. Kalori, makrolarla tutarlı olsun (protein ve karbonhidrat 4, yağ 9 kcal/g).
- Fotoğrafta ve açıklamada yiyecek ya da içecek yoksa is_food değerini false yap, items listesini boş bırak ve note alanında nedenini yaz.
- Bütün metinleri Türkçe yaz. name öğünün kısa adı olsun (ör. "Tavuklu pilav ve ayran"). note alanına tahmini en çok etkileyen belirsizliği tek kısa cümleyle yaz (ör. "Pilavın yağ miktarı belli değil.").`

const ITEM_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Yiyeceğin ya da içeceğin Türkçe adı' },
    amount: { type: 'string', description: 'Tahmini miktar, ör. "1 tabak (~250 g)"' },
    kcal: { type: 'integer' },
    protein: { type: 'integer', description: 'gram' },
    carbs: { type: 'integer', description: 'gram' },
    fat: { type: 'integer', description: 'gram' },
  },
  required: ['name', 'amount', 'kcal', 'protein', 'carbs', 'fat'],
  additionalProperties: false,
}

export const MEAL_SCHEMA = {
  type: 'object',
  properties: {
    is_food: { type: 'boolean', description: 'Fotoğrafta ya da açıklamada yiyecek veya içecek var mı' },
    name: { type: 'string', description: 'Öğünün kısa adı' },
    items: { type: 'array', items: ITEM_SCHEMA },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Tahminden ne kadar eminsin' },
    note: { type: 'string', description: 'Tahmini en çok etkileyen belirsizlik, tek cümle' },
  },
  required: ['is_food', 'name', 'items', 'confidence', 'note'],
  additionalProperties: false,
}

export interface MealEstimate {
  isFood: boolean
  name: string
  items: MealItem[]
  confidence?: Meal['confidence']
  note?: string
  costUsd: number
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0)
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Claude'un cevabını uygulamanın biçimine çevirir; eksik ya da bozuk alanları düzeltir. */
export function readEstimate(data: unknown, costUsd: number): MealEstimate | undefined {
  if (!data || typeof data !== 'object') return undefined
  const d = data as Record<string, unknown>
  const items = (Array.isArray(d.items) ? d.items : [])
    .map((raw): MealItem => {
      const i = (raw ?? {}) as Record<string, unknown>
      return {
        name: text(i.name),
        amount: text(i.amount) || undefined,
        kcal: num(i.kcal),
        protein: num(i.protein),
        carbs: num(i.carbs),
        fat: num(i.fat),
      }
    })
    .filter((i) => i.name !== '')
  const confidence = text(d.confidence).toLowerCase()
  return {
    isFood: d.is_food !== false && items.length > 0,
    name: text(d.name) || items.map((i) => i.name).join(', '),
    items,
    confidence: confidence === 'low' || confidence === 'medium' || confidence === 'high' ? confidence : undefined,
    note: text(d.note) || undefined,
    costUsd,
  }
}

export async function estimateMeal({
  apiKey,
  photoBase64,
  description,
  signal,
}: {
  apiKey: string
  photoBase64?: string
  description?: string
  signal?: AbortSignal
}): Promise<MealEstimate> {
  const content: Anthropic.ContentBlockParam[] = []
  if (photoBase64) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: photoBase64 } })
  const desc = description?.trim()
  content.push({
    type: 'text',
    text: desc ? `Açıklama: ${desc}` : 'Bu öğünün kalori ve makrolarını tahmin et.',
  })
  const result = await askJson({ apiKey, system: FOOD_SYSTEM, content, schema: MEAL_SCHEMA, effort: 'low', signal })
  if (result.stopReason === 'refusal') throw new Error('Claude bu fotoğrafı değerlendirmedi. Başka bir fotoğraf dene ya da elle gir.')
  const estimate = readEstimate(result.data, result.costUsd)
  if (!estimate) throw new Error('Tahmin okunamadı. Tekrar dene ya da elle gir.')
  return estimate
}
