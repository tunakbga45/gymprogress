// Claude cevaplarındaki basit Markdown'ı bloklara ayırır (paragraf, liste, başlık).

export type Block = { kind: 'p'; lines: string[] } | { kind: 'ul' | 'ol'; items: string[] } | { kind: 'h'; text: string }

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+(.*)$/

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const line of text.split('\n')) {
    const last = blocks[blocks.length - 1]
    const bullet = line.match(BULLET)
    const numbered = line.match(NUMBERED)
    const heading = line.match(HEADING)
    if (line.trim() === '' || /^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push({ kind: 'p', lines: [] })
    } else if (heading) {
      blocks.push({ kind: 'h', text: heading[1] })
    } else if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol'
      const item = (bullet ?? numbered)![1]
      if (last?.kind === kind) last.items.push(item)
      else blocks.push({ kind, items: [item] })
    } else if (last?.kind === 'p') {
      last.lines.push(line)
    } else if ((last?.kind === 'ul' || last?.kind === 'ol') && /^\s{2,}\S/.test(line)) {
      // Madde içinde alt satır.
      last.items[last.items.length - 1] += ` ${line.trim()}`
    } else {
      blocks.push({ kind: 'p', lines: [line] })
    }
  }
  return blocks.filter((b) => (b.kind === 'p' ? b.lines.length > 0 : true))
}
