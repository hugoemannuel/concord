import { useNow } from '../../disappearing/hooks/useNow'
import { isMutedNow } from '../lib/notificationMute'
import { useNotifySettingsStore } from '../store/notifySettingsStore'

/** Servidor e canais silenciados agora (o prazo vencido conta como reativado): a lista esmaece, como no desktop. */
export function useMutedChannels(serverId: string | undefined) {
  const now = useNow(30_000)
  const server = useNotifySettingsStore((s) => (serverId ? s.servers[serverId] : undefined))
  const channels = useNotifySettingsStore((s) => s.channels)
  return {
    serverMuted: isMutedNow(server, now),
    isChannelMuted: (channelId: string) => isMutedNow(channels[channelId], now)
  }
}
