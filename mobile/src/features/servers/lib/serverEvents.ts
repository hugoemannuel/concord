import type { WsEvent } from '../../../shared/api/ws'
import type { ServerMember } from '../api/members'
import type { Server } from '../api/servers'

// O servidor e os membros ao vivo (cópia adaptada do desktop: chat/store/wsEvents/servers e
// servers/store/serverEvents). Canais e cargos têm os hooks deles.

export interface ServerEventDeps {
  replaceServer: (server: Server) => void
  upsertMember: (serverId: string, member: ServerMember) => void
  patchMember: (serverId: string, userId: string, patch: Partial<ServerMember>) => void
  removeMember: (serverId: string, userId: string) => void
  /** Saiu, foi expulso ou banido (reason "leave", "kick" ou "ban"), ou o servidor foi apagado (''). */
  onLost: (serverId: string, reason: string) => void
}

const REASON_VERB: Record<string, string> = { kick: 'expulso', ban: 'banido' }

/** Texto do aviso quando a pessoa perde o servidor (sem aviso se ela mesma saiu). */
export function removedMessage(reason: string, serverName: string | undefined): string | null {
  const verb = REASON_VERB[reason]
  if (!verb) return null
  return `Você foi ${verb} ${serverName ? `de “${serverName}”` : 'do servidor'}.`
}

interface Payload {
  server_id?: string
  user_id?: string
  reason?: string
  nickname?: string | null
  server?: Server
  member?: ServerMember
}

type Handler = (serverId: string, p: Payload, deps: ServerEventDeps) => void

const onMember: Handler = (serverId, p, deps) => {
  if (p.member?.user_id) deps.upsertMember(serverId, p.member)
}

const HANDLERS: Record<string, Handler> = {
  'server:update': (_id, p, deps) => p.server && deps.replaceServer(p.server),
  'server:removed': (id, p, deps) => deps.onLost(id, p.reason ?? ''),
  'server:delete': (id, _p, deps) => deps.onLost(id, ''),
  'server:member:join': onMember,
  'server:member:update': onMember,
  'server:member:nickname': (id, p, deps) => p.user_id && deps.patchMember(id, p.user_id, { nickname: p.nickname ?? null }),
  'server:member:leave': (id, p, deps) => p.user_id && deps.removeMember(id, p.user_id)
}

export function handleServerEvent(event: WsEvent, deps: ServerEventDeps): void {
  const payload = (event.payload ?? {}) as Payload
  if (payload.server_id) HANDLERS[event.type]?.(payload.server_id, payload, deps)
}
