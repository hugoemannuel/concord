import { useShallow } from 'zustand/react/shallow'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { hasVoice } from '../../call/lib/voiceChannels'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { isMutedNow } from '../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { serverRailView, type ServerRailView } from '../lib/serverRailView'

/**
 * Os selos de cada servidor pedido (não lidas ou menções, voz, pedidos de entrada). Cada ícone pede só os dele:
 * uma mensagem num servidor redesenha um ícone, não a tela inteira.
 */
export function useRailViews(ids: readonly string[], selectedId: string | null, now: number): ServerRailView[] {
  const mentions = useUnreadStore(useShallow((s) => ids.map((id) => s.mentionsByServer[id])))
  const unread = useUnreadStore(useShallow((s) => ids.map((id) => s.byServer[id])))
  const requests = usePendingCountsStore(useShallow((s) => ids.map((id) => s.counts[id])))
  const muted = useNotifySettingsStore(useShallow((s) => ids.map((id) => isMutedNow(s.servers[id], now))))
  const calls = useVoiceChannelsStore(useShallow((s) => ids.map((id) => hasVoice(s.channels, id))))
  const mine = useCallSessionStore((s) => (isInCall(s) ? s.serverId : null))
  return ids.map((id, i) =>
    serverRailView({
      muted: muted[i]!,
      isActive: id === selectedId,
      mentions: mentions[i],
      unread: unread[i],
      requests: requests[i],
      inMyCall: id === mine,
      hasCall: calls[i]!
    })
  )
}
