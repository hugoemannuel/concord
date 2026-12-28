import type { Channel } from '../api/channels'
import type { ChannelMenuContext } from '../lib/channelMenu'
import { Perm } from '../lib/permissions'
import { primaryChannelId } from '../lib/primaryChannel'
import { useServersStore } from '../store/serversStore'
import { useServerSettingsAccess } from './useServerSettingsAccess'

const NONE: Channel[] = []

/** O que esta pessoa pode fazer no canal, para montar o menu dele. */
export function useChannelMenuContext(serverId: string, channel: Channel): ChannelMenuContext {
  const access = useServerSettingsAccess(serverId)
  const server = useServersStore((s) => s.servers.find((sv) => sv.id === serverId))
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NONE)
  return {
    channel,
    isPrimary: primaryChannelId(server, channels) === channel.id,
    canManageChannels: access.can(Perm.MANAGE_CHANNELS),
    canManageServer: access.can(Perm.MANAGE_SERVER),
    canManageRolesHere: access.canInChannel(channel.id, Perm.MANAGE_ROLES),
    canInvite: access.can(Perm.CREATE_INVITE)
  }
}
