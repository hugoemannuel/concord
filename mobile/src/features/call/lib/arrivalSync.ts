import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'
import { useVoiceListStore } from '../store/voiceListStore'
import { voiceMembers } from './recentArrivals'

/** Liga o selo "Chegou" à lista dos canais de voz do servidor aberto (os eventos dela e a busca periódica). */
export function trackArrivals(): () => void {
  const arrivals = useRecentArrivalsStore.getState
  const offList = useVoiceListStore.subscribe((now, before) => {
    if (now.calls === before.calls || !now.serverId) return
    // Servidor recém-aberto: a lista vazia de quem ainda não carregou não é base para ninguém.
    if (now.serverId !== before.serverId) return arrivals().resetBaseline()
    arrivals().ingest(now.serverId, voiceMembers(now.calls), useAuthStore.getState().user?.id)
  })
  const offReconnect = onRealtimeReconnect(() => arrivals().resetBaseline())
  return () => {
    offList()
    offReconnect()
  }
}
