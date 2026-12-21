import { useCallStore } from '../../call/store/callStore'
import { useServerStore } from '../store/serverStore'
import { serverMemberLook, type MemberLook } from '../lib/memberLook'
import type { Role } from '../lib/permissions'
import type { RolePaint } from '../lib/rolePaint'

/**
 * Apelidos do servidor (userId -> apelido), ou undefined fora de servidor
 * (DM, grupo, amigos): aí ninguém tem apelido. Use com serverDisplayName.
 */
export function useServerNicknames(
  serverId: string | null | undefined
): Record<string, string> | undefined {
  return useServerStore((s) => (serverId ? s.nicknames[serverId] : undefined))
}

/** Apelido de uma pessoa no servidor (undefined se não tem ou fora de servidor). */
export function useServerNickname(
  serverId: string | null | undefined,
  userId: string | null | undefined
): string | undefined {
  return useServerStore((s) => (serverId && userId ? s.nicknames[serverId]?.[userId] : undefined))
}

/** O que os cargos dão à pessoa no servidor aberto (undefined fora dele). */
function lookIn(
  s: ReturnType<typeof useServerStore.getState>,
  serverId: string | null | undefined,
  userId: string | null | undefined
): MemberLook | undefined {
  return serverMemberLook({
    serverId,
    currentServerId: s.currentServer?.id,
    userId,
    members: s.currentMembers,
    roles: s.roles
  })
}

/**
 * Cor do cargo mais alto com cor que a pessoa tem no servidor (undefined se
 * não tem cargo colorido ou fora de servidor). Passe ao StyledName.
 */
export function useServerMemberPaint(
  serverId: string | null | undefined,
  userId: string | null | undefined
): RolePaint | undefined {
  return useServerStore((s) => lookIn(s, serverId, userId)?.paint)
}

/** O cargo mais alto com ícone que a pessoa tem no servidor. */
export function useServerMemberIconRole(
  serverId: string | null | undefined,
  userId: string | null | undefined
): Role | undefined {
  return useServerStore((s) => lookIn(s, serverId, userId)?.iconRole)
}

/** A cor do cargo da pessoa no servidor da call em que estou (call de DM: nenhuma). */
export function useCallMemberPaint(userId: string): RolePaint | undefined {
  const serverId = useCallStore((s) => (s.type === 'channel' ? s.serverId : null))
  return useServerMemberPaint(serverId, userId)
}

/**
 * Apelidos do servidor da call em que estou (canal de voz), mesmo que eu
 * esteja olhando outro servidor. Call de DM: undefined (sem apelido).
 */
export function useCallNicknames(): Record<string, string> | undefined {
  const serverId = useCallStore((s) => (s.type === 'channel' ? s.serverId : null))
  return useServerNicknames(serverId)
}
