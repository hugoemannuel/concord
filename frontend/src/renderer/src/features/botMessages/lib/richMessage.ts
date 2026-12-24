// O que muda numa mensagem quando quem escreve é bot ou webhook.
import type { Message } from '../../chat/api/messages'

/** Selo ao lado do nome. */
export type AuthorTag = 'BOT' | 'Webhook'

export function authorTag(message: Pick<Message, 'webhook_id' | 'author'>): AuthorTag | null {
  if (message.webhook_id) return 'Webhook'
  return message.author?.is_bot ? 'BOT' : null
}

type LookSource = Pick<Message, 'webhook_id' | 'author'>

const lookKey = (m: LookSource): string =>
  JSON.stringify([m.webhook_id, m.author?.display_name, m.author?.avatar_url ?? null])

/**
 * Duas mensagens do mesmo autor parecem da mesma pessoa? Um webhook pode
 * trocar nome e foto a cada mensagem; aí cada uma mostra o seu.
 */
export function sameAuthorLook(a: LookSource, b: LookSource): boolean {
  if (!a.webhook_id && !b.webhook_id) return true
  return lookKey(a) === lookKey(b)
}

/** O texto que aparece: a reserva para app antigo repete o embed, então some. */
export function shownContent(message: Pick<Message, 'content' | 'content_is_fallback'>): string {
  return message.content_is_fallback ? '' : message.content
}

export function hasRichContent(message: Pick<Message, 'embeds' | 'components'>): boolean {
  return Boolean(message.embeds?.length || message.components?.length)
}
