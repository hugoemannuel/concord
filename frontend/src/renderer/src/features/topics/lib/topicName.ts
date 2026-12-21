import { stripMarkdown } from '../../chat/lib/markdown/stripMarkdown'

const SUGGESTED_MAX = 60
/** Emoji personalizado no texto da mensagem: não vira nome. */
const CUSTOM_EMOJI = /<a?:[^>]+>/g

/** Nome sugerido para o tópico: o começo da mensagem, em uma linha e sem cortar palavra. */
export function suggestedName(content: string | undefined): string {
  const text = stripMarkdown((content ?? '').replace(CUSTOM_EMOJI, ' ')).replace(/\s+/g, ' ').trim()
  if (text.length <= SUGGESTED_MAX) return text
  const cut = text.slice(0, SUGGESTED_MAX + 1)
  const space = cut.lastIndexOf(' ')
  return cut.slice(0, space > 0 ? space : SUGGESTED_MAX).trim()
}
