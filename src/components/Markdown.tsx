import type { ReactNode } from 'react'
import { parseBlocks } from '../lib/markdown'

// Claude'un cevaplarındaki basit biçimleri (paragraf, madde listesi, **kalın**)
// gösterir. HTML olarak eklemez; metin her zaman düz metin olarak basılır.

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  )
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      {parseBlocks(text).map((b, i) => {
        if (b.kind === 'h') return <p key={i} className="md-h">{inline(b.text.replace(/\*\*/g, ''))}</p>
        if (b.kind === 'p') {
          return (
            <p key={i}>
              {b.lines.map((line, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(line)}
                </span>
              ))}
            </p>
          )
        }
        const List = b.kind
        return (
          <List key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}
