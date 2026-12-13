import type { Message } from '../../chat/api/messages'
import type { PurgeScope } from './purgeScope'

// Ao terminar a limpeza, as salas já carregadas na tela de quem limpou perdem
// as mensagens dela que entraram no alcance (o servidor não avisa ninguém).

export interface PruneContext {
  me: string
  now: number
  channelsByServer: Record<string, string[]>
  /** Canais de sistema conhecidos: lá a limpeza não apaga. */
  systemChannels: Set<string>
}

const CUTOFF_MS: Record<PurgeScope['since'], number | null> = {
  '1h': 3600_000,
  '24h': 24 * 3600_000,
  '7d': 7 * 24 * 3600_000,
  '30d': 30 * 24 * 3600_000,
  all: null
}

function roomInScope(room: string, scope: PurgeScope, ctx: PruneContext): boolean {
  const [kind, id] = room.split(':')
  if (kind === 'channel' && ctx.systemChannels.has(id)) return false
  switch (scope.where) {
    case 'all':
      return true
    case 'dms':
      return kind === 'conversation'
    case 'dm':
      return kind === 'conversation' && id === scope.targetId
    case 'server':
      return kind === 'channel' && (ctx.channelsByServer[scope.targetId ?? ''] ?? []).includes(id)
  }
}

export function prunePurged(
  byRoom: Record<string, Message[]>,
  scope: PurgeScope,
  ctx: PruneContext
): Record<string, Message[]> {
  const window = CUTOFF_MS[scope.since]
  const since = window === null ? -Infinity : ctx.now - window
  const gone = (m: Message): boolean => m.author_id === ctx.me && Date.parse(m.created_at) >= since
  const out: Record<string, Message[]> = {}
  for (const [room, messages] of Object.entries(byRoom)) {
    const hit = roomInScope(room, scope, ctx) && messages.some(gone)
    out[room] = hit ? messages.filter((m) => !gone(m)) : messages
  }
  return out
}
