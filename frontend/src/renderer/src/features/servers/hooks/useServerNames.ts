import { isDirectCall } from '../../call/lib/callKind'
import { useCallStore } from '../../call/store/callStore'
import { useFriendNickname, useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { useServerStore } from '../store/serverStore'
import { serverMemberLook, type MemberLook, type RoleIconView } from '../lib/memberLook'
import type { RolePaint } from '../lib/rolePaint'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'

/**
 * Os apelidos que valem aqui (userId -> apelido): os do servidor ou, fora de
 * servidor (DM, grupo), os que dei aos meus amigos. Use com serverDisplayName.
 */
export function useServerNicknames(
  serverId: string | null | undefined
): Record<string, string> | undefined {
  const server = useServerStore((s) => (serverId ? s.nicknames[serverId] : undefined))
  const friends = useFriendNicknames()
  return serverId ? server : friends
}

/** O apelido de uma pessoa: o do servidor ou, fora dele, o que dei a ela (ver useServerNicknames). */
export function useServerNickname(
  serverId: string | null | undefined,
  userId: string | null | undefined
): string | undefined {
  const server = useServerStore((s) =>
    serverId && userId ? s.nicknames[serverId]?.[userId] : undefined
  )
  const friend = useFriendNickname(userId)
  return serverId ? server : friend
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
): RoleIconView | undefined {
  return useServerStore((s) => lookIn(s, serverId, userId)?.iconRole)
}

/** A cor do cargo da pessoa no servidor da call em que estou (call de DM: nenhuma). */
export function useCallMemberPaint(userId: string): RolePaint | undefined {
  const serverId = useCallStore((s) => (s.type === 'channel' ? s.serverId : null))
  return useServerMemberPaint(serverId, userId)
}

/**
 * Os apelidos que dei a amigos, só numa chamada direta (DM ou grupo): vale mesmo com um
 * servidor aberto na tela (a chamada não é dele).
 */
export function useDirectCallNicknames(): Record<string, string> | undefined {
  const direct = useCallStore((s) => isDirectCall(s.type))
  return useFriendNicknameStore((s) => (direct ? s.nicknames : undefined))
}

/**
 * Os apelidos que valem na call em que estou: os do servidor dela (canal de
 * voz), mesmo que eu esteja olhando outro, ou os de amigos na chamada direta.
 */
export function useCallNicknames(): Record<string, string> | undefined {
  const serverId = useCallStore((s) => (s.type === 'channel' ? s.serverId : null))
  const server = useServerStore((s) => (serverId ? s.nicknames[serverId] : undefined))
  return useDirectCallNicknames() ?? server
}
