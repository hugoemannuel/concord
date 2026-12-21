import { useMemo } from 'react'
import { memberLook, type MemberLook } from '../lib/roleLook'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'

const NONE: never[] = []

/** Cor e ícone de cargo de cada membro do servidor (vazio em DM e grupo): o chat consulta por autor. */
export function useMemberLooks(serverId: string | undefined): Map<string, MemberLook> {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  return useMemo(() => new Map(members.map((m) => [m.user_id, memberLook(roles, m.role_ids)])), [members, roles])
}
