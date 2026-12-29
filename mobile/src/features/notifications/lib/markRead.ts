import { useUnreadStore } from '../../chat/store/unreadStore'
import { clearTray } from './tray'

/** "Marcar como lido" num canal: some o selo e os avisos dele na bandeja do Android. */
export function markChannelRead(channelId: string, serverId: string): void {
  const unread = useUnreadStore.getState()
  unread.clearChannel(channelId, serverId)
  unread.save()
  void clearTray({ kind: 'channel', id: channelId })
}

/** "Marcar como lido" no servidor: todos os canais e tópicos dele. */
export function markServerRead(serverId: string): void {
  const unread = useUnreadStore.getState()
  const channels = Object.keys(unread.serverOf).filter((id) => unread.serverOf[id] === serverId)
  unread.forgetServer(serverId)
  unread.save()
  for (const id of channels) void clearTray({ kind: 'channel', id })
}
