// Adaptado do desktop (frontend/src/renderer/src/features/chat/lib/messageSearch.ts): mesmos textos. Mudou lá, mude aqui.
import { foldSearchText, parseSearchQuery, type SearchSort } from './messageSearch'

// ---------------------------------------------------------------------------
// Resultados

export interface HighlightPart {
  text: string
  match: boolean
}

/**
 * Divide o texto em pedaços, marcando onde os termos aparecem (sem acento nem
 * maiúscula, como a busca). Pedaços que se encostam viram um só.
 */
export function highlightParts(content: string, terms: string[]): HighlightPart[] {
  const wanted = terms.map(foldSearchText).filter((t) => t.length > 0)
  if (!content) return []
  if (wanted.length === 0) return [{ text: content, match: false }]

  // Texto dobrado com o índice de cada caractere no original.
  let folded = ''
  const origin: number[] = []
  for (let i = 0; i < content.length;) {
    const cp = content.codePointAt(i) ?? 0
    const ch = String.fromCodePoint(cp)
    const f = foldSearchText(ch)
    for (let k = 0; k < f.length; k++) origin.push(i)
    folded += f
    i += ch.length
  }
  origin.push(content.length)

  const marked = new Array<boolean>(content.length).fill(false)
  for (const term of wanted) {
    for (let at = folded.indexOf(term); at >= 0; at = folded.indexOf(term, at + 1)) {
      const from = origin[at]
      const lastIdx = origin[at + term.length - 1]
      const lastCp = content.codePointAt(lastIdx) ?? 0
      const to = lastIdx + String.fromCodePoint(lastCp).length
      for (let i = from; i < to; i++) marked[i] = true
    }
  }

  const parts: HighlightPart[] = []
  for (let i = 0; i < content.length; i++) {
    const last = parts[parts.length - 1]
    if (last && last.match === marked[i]) last.text += content[i]
    else parts.push({ text: content[i], match: marked[i] })
  }
  return parts
}

/** Termos para destacar: só o texto livre (filtros não aparecem no texto). */
export function highlightTerms(raw: string): string[] {
  return parseSearchQuery(raw).terms
}

/** "1 resultado", "25 resultados", "1000+ resultados". */
export function resultCountLabel(total: number, capped: boolean): string {
  if (capped) return `${total}+ resultados`
  return total === 1 ? '1 resultado' : `${total} resultados`
}

export const SORT_LABELS: Record<SearchSort, string> = {
  newest: 'Mais recentes',
  oldest: 'Mais antigas',
  relevance: 'Relevância'
}

/** A sala de um resultado: o canal (busca no servidor) ou a conversa; null quando o servidor não mandou. */
export function resultRoom(result: { channel_id?: string | null; conversation_id?: string | null }): string | null {
  if (result.channel_id) return `channel:${result.channel_id}`
  if (result.conversation_id) return `conversation:${result.conversation_id}`
  return null
}
