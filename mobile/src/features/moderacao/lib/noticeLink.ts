// Cópia do desktop (frontend/src/renderer/src/features/moderacao/lib/noticeLink.ts): mantenha os dois iguais.
import { linkify } from '../../chat/lib/linkify'

/** O link do aviso que o Salinha Bot manda na DM (backend: moderacao.NoticePath). */
const PATH = /^\/aviso\/([0-9a-f-]{36})\/?$/i

export function noticeIdFromLink(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return PATH.exec(url.pathname)?.[1] ?? null
  } catch {
    return null
  }
}

/** O id do aviso linkado na mensagem, ou null. */
export function noticeIdInMessage(content: string): string | null {
  for (const part of linkify(content)) {
    const id = part.href ? noticeIdFromLink(part.href) : null
    if (id) return id
  }
  return null
}

/** Até quando responder, no fuso de quem lê. */
export const deadlineText = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
