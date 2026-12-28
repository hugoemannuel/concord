// Ao começar a limpeza, o chat aberto de quem limpou perde as mensagens dela que entraram no alcance: o servidor não
// avisa ninguém. A regra é a do desktop (messagepurge/lib/purgeLocal), para uma sala de cada vez.
import type { Message } from '../../chat/api/messages'
import type { PurgeScope } from './purgeScope'

/** Evento só deste aparelho, pelo mesmo caminho dos eventos do servidor. */
export const LOCAL_PURGE = 'local:messages:purged'

export interface LocalPurge {
  scope: PurgeScope
  me: string
  /** Quando a limpeza foi pedida: "última hora" conta a partir daqui. */
  now: number
  /** Canais e tópicos do servidor escolhido. */
  channelIds: string[]
  /** Canais de sistema conhecidos: lá a limpeza não apaga. */
  systemChannelIds: string[]
}

export interface PurgeRoom {
  kind: 'channel' | 'conversation'
  id: string
}

const HOUR_MS = 3600_000
const CUTOFF_MS: Record<PurgeScope['since'], number> = { '1h': HOUR_MS, '24h': 24 * HOUR_MS, '7d': 7 * 24 * HOUR_MS, '30d': 30 * 24 * HOUR_MS, all: Infinity }

export function purgeReaches({ kind, id }: PurgeRoom, { scope, channelIds, systemChannelIds }: LocalPurge): boolean {
  if (kind === 'channel' && systemChannelIds.includes(id)) return false
  switch (scope.where) {
    case 'all':
      return true
    case 'dms':
      return kind === 'conversation'
    case 'dm':
      return kind === 'conversation' && id === scope.targetId
    case 'server':
      return kind === 'channel' && channelIds.includes(id)
  }
}

/** Saiu nesta limpeza: é minha e está dentro do período. */
export const wasPurged = (m: Message, { scope, me, now }: LocalPurge): boolean => m.author_id === me && Date.parse(m.created_at) >= now - CUTOFF_MS[scope.since]
