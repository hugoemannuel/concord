import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useRulesPending } from '../../boasvindas/store/boasVindasStore'
import { computeBase, Perm, rolesOfMember, type Role } from '../lib/permissions'
import { roleIdsOf, useMyRolesStore } from '../store/myRolesStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'

export interface ServerAccess {
  isOwner: boolean
  /** CREATE_INVITE (por padrão, todo membro). Sem os cargos ainda, mostra: o servidor decide. */
  canInvite: boolean
}

/** O que o menu do servidor mostra: pelo dono e pelos cargos (o servidor é quem decide de verdade). */
export function serverAccessOf(ownerId: string | undefined, meId: string | undefined, roles: Role[] | undefined, myRoleIds: string[]): ServerAccess {
  const isOwner = Boolean(meId && meId === ownerId)
  if (!roles?.length) return { isOwner, canInvite: true }
  const everyone = roles.find((r) => r.is_default)?.permissions ?? 0
  const perms = computeBase(ownerId, meId, everyone, rolesOfMember(roles, myRoleIds))
  return { isOwner, canInvite: (perms & Perm.CREATE_INVITE) !== 0 }
}

export function useServerAccess(serverId: string): ServerAccess {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const rulesPending = useRulesPending(serverId)
  const roles = useServerRolesStore((s) => s.byServer[serverId])
  const myRoleIds = useMyRolesStore((s) => roleIdsOf(s, meId, serverId))
  useEffect(() => {
    void useServerRolesStore.getState().load(serverId)
  }, [serverId])
  const access = serverAccessOf(ownerId, meId, roles, myRoleIds)
  // Sem aceitar as regras não se convida; o dono nunca fica preso (ADR 0119).
  return rulesPending && !access.isOwner ? { ...access, canInvite: false } : access
}
