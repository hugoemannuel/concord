import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { channelPermsOf } from '../../servers/lib/channelAccess'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { channelChatPermissions, DIRECT_CHAT_PERMISSIONS, UNKNOWN_CHAT_PERMISSIONS, type ChatPermissions } from '../lib/chatPermissions'

/**
 * O que a pessoa pode fazer nas mensagens deste chat. Em canal, calcula pelos cargos do servidor (carregados
 * ao abrir e de novo quando o servidor avisa que as permissões mudaram); em DM e grupo, o fixo.
 */
export function useChatPermissions(serverId: string | undefined, channelId: string | undefined): ChatPermissions {
  const meId = useAuthStore((s) => s.user?.id)
  const roles = useServerRolesStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const myRoleIds = useMyRolesStore((s) => roleIdsOf(s, meId, serverId))
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const channel = useServersStore((s) => (serverId ? s.channelsByServer[serverId]?.find((c) => c.id === channelId) : undefined))

  useEffect(() => {
    if (!serverId || !channelId) return
    void useServerRolesStore.getState().load(serverId)
    return onWsEvent((event) => {
      const changed = (event.payload as { server_id?: string } | null)?.server_id
      if (event.type === 'server:permissions:invalidate' && changed === serverId) void useServerRolesStore.getState().load(serverId)
    })
  }, [serverId, channelId])

  if (!serverId || !channelId) return DIRECT_CHAT_PERMISSIONS
  if (!roles || !channel) return UNKNOWN_CHAT_PERMISSIONS
  return channelChatPermissions(channelPermsOf({ ownerId, meId, myRoleIds, roles, channel }), Boolean(channel.is_system))
}
