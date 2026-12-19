import { describe, expect, it } from 'vitest'
import { parseBlocks } from './markdown'

describe('basit Markdown', () => {
  it('paragraf, madde ve numaralı listeleri ayırır', () => {
    const text = 'Kısa cevap: **artır**.\nİkinci satır.\n\n- bir\n- iki\n  devamı\n\n1. ilk\n2. ikinci\n## Başlık'
    expect(parseBlocks(text)).toEqual([
      { kind: 'p', lines: ['Kısa cevap: **artır**.', 'İkinci satır.'] },
      { kind: 'ul', items: ['bir', 'iki devamı'] },
      { kind: 'ol', items: ['ilk', 'ikinci'] },
      { kind: 'h', text: 'Başlık' },
    ])
  })

  it('kalın yazıyla başlayan satırı madde sanmaz', () => {
    expect(parseBlocks('**Not:** dikkat')).toEqual([{ kind: 'p', lines: ['**Not:** dikkat'] }])
  })
})
