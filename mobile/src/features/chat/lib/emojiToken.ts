// Emojis personalizados no texto: vão como <:nome:id>, igual ao desktop
// (frontend/.../features/emojis/lib/emojiToken.ts).

const NAME = '[A-Za-z0-9_]{2,32}'
const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

export interface EmojiPart {
  text: string
  emoji?: { id: string; name: string }
}

/** Separa os <:nome:id> do resto do texto. */
export function splitCustomEmojis(text: string): EmojiPart[] {
  if (!text.includes('<:')) return [{ text }]
  const parts: EmojiPart[] = []
  const re = new RegExp(`<:(${NAME}):(${UUID})>`, 'g')
  let last = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: m[0], emoji: { name: m[1], id: m[2] } })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** Mais que isso numa mensagem só de emojis e eles voltam ao tamanho normal. */
const MAX_JUMBO = 27

/** Mensagem só com emojis personalizados (e espaços): mostra grandes, como no desktop. */
export function isEmojiOnly(parts: { text: string; emoji?: unknown }[]): boolean {
  let count = 0
  for (const part of parts) {
    if (part.emoji) count++
    else if (part.text.trim()) return false
  }
  return count > 0 && count <= MAX_JUMBO
}

export function emojiFileUrl(apiBaseUrl: string, emojiId: string, token: string): string {
  return `${apiBaseUrl}/emojis/${encodeURIComponent(emojiId)}/file?token=${encodeURIComponent(token)}`
}

// Na reação o emoji personalizado vai como <:id> (cabe no limite da coluna), como no desktop.
const REACTION_RE = new RegExp(`^<:(${UUID})>$`)

/** Id do emoji personalizado de uma reação, ou null se é um emoji comum. */
export function reactionEmojiId(emoji: string): string | null {
  return REACTION_RE.exec(emoji)?.[1] ?? null
}
