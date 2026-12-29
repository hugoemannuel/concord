import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useRulesPending } from '../../boasvindas/store/boasVindasStore'
import { computeBase, rolesOfMember } from '../../servers/lib/permissions'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { canAddExpression, canManageExpression } from '../lib/expressionRules'

interface ExpressionRights {
  canAdd: boolean
  /** Apagar: quem enviou, em qualquer servidor; o resto, só com Gerenciar expressões no servidor aberto. */
  canDelete: (item: { uploader_id?: string; server_id: string }) => boolean
}

/** O que a pessoa pode fazer com os emojis ou figurinhas pelo seletor. Sem os cargos ainda, nada além dos próprios. */
export function useExpressionRights(kind: 'emoji' | 'sticker', serverId: string | null | undefined): ExpressionRights {
  const meId = useAuthStore((s) => s.user?.id)
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const myRoleIds = useMyRolesStore((s) => roleIdsOf(s, meId, serverId ?? undefined))
  const rulesPending = useRulesPending(serverId ?? undefined)
  useEffect(() => {
    if (serverId) void useServerRolesStore.getState().load(serverId)
  }, [serverId])
  const everyone = roles?.find((r) => r.is_default)?.permissions ?? 0
  const perms = roles && !rulesPending ? computeBase(ownerId, meId, everyone, rolesOfMember(roles, myRoleIds)) : 0
  return {
    canAdd: canAddExpression(kind, perms),
    canDelete: (item) => canManageExpression({ uploader_id: item.uploader_id ?? '' }, meId, item.server_id === serverId ? perms : 0)
  }
}
