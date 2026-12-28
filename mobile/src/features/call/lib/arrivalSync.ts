import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { voiceMembers } from './recentArrivals'
import { serverVoice } from './voiceChannels'

/** Liga o selo "Chegou" à lista dos canais de voz do servidor aberto (os eventos dela e a busca periódica). */
export function trackArrivals(): () => void {
  const arrivals = useRecentArrivalsStore.getState
  // O servidor aberto cuja lista já foi lida: antes disso (abriu agora, a conexão voltou) ela não é base para ninguém.
  let read: string | null = null
  const offList = useVoiceChannelsStore.subscribe((now, before) => {
    const { serverId } = useSelectedServerStore.getState()
    if (now.lastRead !== before.lastRead && now.lastRead?.serverId === serverId) read = serverId
    if (!serverId || read !== serverId || now.channels === before.channels) return
    arrivals().ingest(serverId, voiceMembers(serverVoice(now.channels, serverId)), useAuthStore.getState().user?.id)
  })
  const offReconnect = onRealtimeReconnect(() => {
    read = null
    arrivals().resetBaseline()
  })
  return () => {
    offList()
    offReconnect()
  }
}
