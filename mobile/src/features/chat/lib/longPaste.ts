import { MAX_ATTACHMENTS_PER_MESSAGE } from './attachments'
import { MAX_MESSAGE_CHARS } from './messageLimit'

// Porte do desktop (chat/lib/longPaste): texto colado que não cabe numa mensagem vira o anexo message.txt. O celular não
// avisa que foi "colar": o trecho que entrou de uma vez é a diferença entre o texto de antes e o de agora.

/** O trecho que entrou de `before` para `after` (o que está no meio, entre o começo e o fim iguais). */
export function insertedPiece(before: string, after: string): string {
  const shortest = Math.min(before.length, after.length)
  let start = 0
  while (start < shortest && before[start] === after[start]) start++
  let end = 0
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++
  return after.slice(start, after.length - end)
}

/**
 * O texto colado que vira arquivo; null = cola normal. `draftCount`: anexos já no campo; null = sem permissão de anexar.
 */
export function longPaste(before: string, after: string, draftCount: number | null): string | null {
  if (after.length <= MAX_MESSAGE_CHARS) return null
  if (draftCount === null || draftCount >= MAX_ATTACHMENTS_PER_MESSAGE) return null
  const piece = insertedPiece(before, after)
  return piece.length > MAX_MESSAGE_CHARS ? piece : null
}
