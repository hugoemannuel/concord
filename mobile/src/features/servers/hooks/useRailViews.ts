import { useShallow } from 'zustand/react/shallow'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { hasVoice } from '../../call/lib/voiceChannels'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { isMutedNow } from '../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import type { Server } from '../api/servers'
import { serverRailView, type ServerRailView } from '../lib/serverRailView'
import { isSuspended, suspendedRailView } from '../lib/suspension'

/**
 * Os selos de cada servidor pedido (não lidas ou menções, voz, pedidos de entrada). Cada ícone pede só os dele:
 * uma mensagem num servidor redesenha um ícone, não a tela inteira.
 */
export function useRailViews(servers: readonly Pick<Server, 'id' | 'suspended_at'>[], selectedId: string | null, now: number): ServerRailView[] {
  const ids = servers.map((s) => s.id)
  const mentions = useUnreadStore(useShallow((s) => ids.map((id) => s.mentionsByServer[id])))
  const unread = useUnreadStore(useShallow((s) => ids.map((id) => s.byServer[id])))
  const requests = usePendingCountsStore(useShallow((s) => ids.map((id) => s.counts[id])))
  const muted = useNotifySettingsStore(useShallow((s) => ids.map((id) => isMutedNow(s.servers[id], now))))
  const calls = useVoiceChannelsStore(useShallow((s) => ids.map((id) => hasVoice(s.channels, id))))
  const mine = useCallSessionStore((s) => (isInCall(s) ? s.serverId : null))
  return servers.map((server, i) => {
    const isActive = server.id === selectedId
    if (isSuspended(server)) return suspendedRailView(isActive)
    return serverRailView({ muted: muted[i]!, isActive, mentions: mentions[i], unread: unread[i], requests: requests[i], inMyCall: server.id === mine, hasCall: calls[i]! })
  })
}
