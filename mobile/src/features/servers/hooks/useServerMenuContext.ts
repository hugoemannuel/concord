import { useAuthStore } from '../../auth/store/authStore'
import { useCanReviewWelcome } from '../../boasvindas/hooks/useCanReviewWelcome'
import { useEventAccess } from '../../events/hooks/useEventAccess'
import { appServerSections } from '../lib/appServerSettings'
import { Perm } from '../lib/permissions'
import type { ServerMenuContext } from '../lib/serverMenu'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerAccess } from './useServerAccess'
import { useServerSettingsAccess } from './useServerSettingsAccess'

/** O que esta pessoa pode no servidor do menu, aberto ou não (carrega membros e cargos dele). */
export function useServerMenuContext(serverId: string): ServerMenuContext {
  const { isOwner, canInvite } = useServerAccess(serverId)
  const access = useServerSettingsAccess(serverId)
  const canConfigureEvents = useEventAccess(serverId)?.configure
  const canReviewWelcome = useCanReviewWelcome(serverId)
  const meId = useAuthStore((s) => s.user?.id)
  const isMember = useServerMembersStore((s) => s.byServer[serverId]?.some((m) => m.user_id === meId) ?? false)
  return {
    isOwner,
    canInvite,
    canReviewWelcome,
    canChangeOwnNickname: isMember && meId !== undefined && access.canChangeNickname(meId),
    canOpenSettings: appServerSections(access.perms, access.isOwner, canConfigureEvents).length > 0,
    canManageChannels: access.can(Perm.MANAGE_CHANNELS)
  }
}
