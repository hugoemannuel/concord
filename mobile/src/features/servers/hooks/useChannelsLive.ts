import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallLockAccessStore } from '../../call/store/callLockAccessStore'
import { dropChannel } from '../lib/localChannels'
import { useServersStore } from '../store/serversStore'

const CHANNEL_EVENTS = new Set([
  'channel:create',
  'channel:update',
  'channel:delete',
  'channel:reorder',
  // Fórum tem eventos próprios: os apps antigos não o conhecem (apagar é channel:delete).
  'forum:channel:create',
  'forum:channel:update',
  'category:changed',
  // Canal ou categoria que virou privada: quem perdeu o acesso deixa de ver na hora.
  'server:permissions:invalidate'
])

function applyChannelEvent(event: WsEvent): void {
  const { server_id: serverId, channel_id: channelId } = (event.payload ?? {}) as { server_id?: string; channel_id?: string }
  if (!CHANNEL_EVENTS.has(event.type) || !serverId) return
  if (event.type === 'server:permissions:invalidate') useCallLockAccessStore.getState().invalidate(serverId)
  // Até a busca voltar, quem está no canal ficaria num chat que não existe mais.
  if (event.type === 'channel:delete' && channelId) dropChannel(serverId, channelId)
  const { channelsByServer, loadChannels } = useServersStore.getState()
  if (channelsByServer[serverId] !== undefined) void loadChannels(serverId)
}

/**
 * Mantém a lista de canais em dia com o que acontece no servidor (canal criado, renomeado, apagado ou
 * reordenado, categoria mudada, inclusive por permissão): recarrega só os servidores cujos canais o app já tem. A sala
 * `server:<id>` é assinada em useUnreadLive.
 */
export function useChannelsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    const loadKnown = (): void => {
      const { channelsByServer, loadChannels } = useServersStore.getState()
      Object.keys(channelsByServer).forEach((serverId) => void loadChannels(serverId))
    }
    const offEvents = onWsEvent(applyChannelEvent)
    const offReconnect = onRealtimeReconnect(loadKnown)
    return () => {
      offEvents()
      offReconnect()
    }
  }, [signedIn])
}
