import { useEffect, useMemo } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { memberLook, type MemberLook } from '../lib/roleLook'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'

const NONE: never[] = []

/** Alguém ganhou ou perdeu um cargo no servidor aberto: o nome muda na hora. */
export function useLiveMemberRoles(serverId: string | undefined): void {
  useEffect(() => {
    if (!serverId) return
    return onWsEvent((event) => {
      if (event.type !== 'server:member:roles') return
      const change = event.payload as { server_id: string; user_id: string; role_ids: string[] }
      if (change.server_id === serverId) useServerMembersStore.getState().patchMember(serverId, change.user_id, { role_ids: change.role_ids })
    })
  }, [serverId])
}

/** Cor e ícone de cargo de cada membro do servidor (vazio em DM e grupo): o chat consulta por autor. */
export function useMemberLooks(serverId: string | undefined): Map<string, MemberLook> {
  useLiveMemberRoles(serverId)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  return useMemo(() => new Map(members.map((m) => [m.user_id, memberLook(roles, m.role_ids)])), [members, roles])
}
