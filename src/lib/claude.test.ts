import type Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { contentForReplay, costUsd, formatUsd, maskKey } from './claude'

type Block = Anthropic.Beta.BetaContentBlockParam

describe('Claude yardımcıları', () => {
  it('maliyeti Haiku 5.5 fiyatlarıyla hesaplar', () => {
    const usd = costUsd({ input_tokens: 1000, cache_creation_input_tokens: 8000, cache_read_input_tokens: 10_000, output_tokens: 1500 })
    // 1000×0,1 + 8000×0,125 + 10000×0,01 + 1500×0,5 = 1950 / 1M
    expect(usd).toBeCloseTo(0.00195, 8)
  })

  it('100 bin tokeni aşan istemde pahalı tarifeyi kullanır', () => {
    const usd = costUsd({ input_tokens: 1000, cache_creation_input_tokens: 0, cache_read_input_tokens: 100_000, output_tokens: 1000 })
    // 1000×0,5 + 100000×0,05 + 1000×2,5 = 8000 / 1M
    expect(usd).toBeCloseTo(0.008, 8)
  })

  it('doları Türkçe biçimde yazar', () => {
    expect(formatUsd(0.00195)).toBe('$0,002')
    expect(formatUsd(0.0412)).toBe('$0,041')
    expect(formatUsd(1.234)).toBe('$1,23')
  })

  it('anahtarı gizler', () => {
    expect(maskKey('sk-ant-api03-abcdefgh1234')).toBe('sk-ant-…1234')
  })

  it('normal cevabı olduğu gibi geri gönderir', () => {
    const content: Block[] = [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'text', text: 'Merhaba' },
    ]
    expect(contentForReplay(content)).toBe(content)
  })

  it('yedek modele geçilen cevapta geçişten önceki thinking bloklarını atar', () => {
    const fallback = { type: 'fallback', from: { model: 'a' }, to: { model: 'b' }, trigger: { type: 'refusal' } } as unknown as Block
    const content: Block[] = [
      { type: 'thinking', thinking: '', signature: 'eski' },
      { type: 'text', text: 'Yarım ' },
      fallback,
      { type: 'thinking', thinking: '', signature: 'yeni' },
      { type: 'text', text: 'cevap' },
    ]
    expect(contentForReplay(content)).toEqual([content[1], fallback, content[3], content[4]])
  })
})
