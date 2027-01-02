import { useEffect, useMemo } from 'react'
import { useLiveMemberRoles } from '../../servers/hooks/useMemberLooks'
import { roleInkOnMedia } from '../../servers/lib/roleInk'
import { memberLook } from '../../servers/lib/roleLook'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useCallSessionStore } from '../store/callSessionStore'

/** O servidor da chamada de canal em que estou (DM e grupo não têm cargo). */
export const useCallServerId = (): string | undefined => useCallSessionStore((s) => (s.kind === 'channel' && s.serverId ? s.serverId : undefined))

/** Garante os cargos e os membros do servidor da chamada: quem entra pela lista de canais pode nunca ter aberto o chat dele. */
export function useLoadCallRoles(): void {
  const serverId = useCallServerId()
  useLiveMemberRoles(serverId)
  useEffect(() => {
    if (!serverId) return
    const roles = useServerRolesStore.getState()
    const members = useServerMembersStore.getState()
    if (!roles.byServer[serverId]) void roles.load(serverId)
    if (!members.byServer[serverId]) void members.load(serverId)
  }, [serverId])
}

/** As cores do cargo mais alto da pessoa no servidor da chamada, legíveis sobre a placa escura do bloco. */
export function useCallNameInk(userId: string): readonly string[] {
  const serverId = useCallServerId()
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const roleIds = useServerMembersStore((s) => (serverId ? s.byServer[serverId]?.find((m) => m.user_id === userId)?.role_ids : undefined))
  return useMemo(() => roleInkOnMedia(memberLook(roles ?? [], roleIds).colorRole), [roles, roleIds])
}
