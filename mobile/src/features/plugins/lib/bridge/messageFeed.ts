// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/messageFeed.ts): mantenha os dois iguais.
import type { Message } from '../../../chat/api/messages'
import type { WsEvent } from '../../../../shared/api/ws'

/** O que o plugin recebe de uma mensagem nova. */
export interface PluginMessage {
  id: string
  texto: string
  criadaEm: string
  autor: { id: string; nome: string }
}

export interface FeedFilter {
  channelId: string
  isBlocked: (userId: string) => boolean
  nameOf: (msg: Message) => string
}

/** Quantos ids lembrar: a mesma mensagem chega pela sala do canal e pela do servidor. */
const REMEMBER = 200

/** Mensagem que nunca vai para um plugin: some sozinha, é do sistema ou não tem texto. */
const isPrivate = (m: Message): boolean => Boolean(m.expires_at || m.view_once || m.system_kind) || !m.content

/**
 * Escolhe, entre os eventos do app, as mensagens novas do canal em que o plugin
 * está aberto. De outro canal, de DM ou de quem a pessoa bloqueou: nada.
 */
export function createMessageFeed({ channelId, isBlocked, nameOf }: FeedFilter): (e: WsEvent) => PluginMessage | null {
  const seen: string[] = []
  return (e) => {
    if (e.type !== 'message:create') return null
    const msg = (e.payload as { message?: Message } | null)?.message
    if (!msg || msg.channel_id !== channelId || isPrivate(msg)) return null
    if (seen.includes(msg.id) || isBlocked(msg.author_id)) return null
    seen.push(msg.id)
    if (seen.length > REMEMBER) seen.shift()
    return {
      id: msg.id,
      texto: msg.content,
      criadaEm: msg.created_at,
      autor: { id: msg.author_id, nome: nameOf(msg) }
    }
  }
}
