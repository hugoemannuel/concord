import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { listServerCalls } from '../api/calls'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'

async function load(serverId: string): Promise<void> {
  try {
    useVoiceChannelsStore.getState().replace(serverId, await listServerCalls(serverId))
  } catch {
    // Fica a lista de antes; a próxima reconexão lê de novo.
  }
}

/**
 * Quem está nos canais de voz dos meus servidores: lê uma vez cada um (ao abrir, ao mudar a lista de servidores e
 * ao reconectar) e segue pelos eventos. Permissão mudou num servidor (canal apareceu ou sumiu): relê só ele.
 */
export function useVoiceChannelsLive(serverIds: string[]): void {
  const key = serverIds.join(',')
  useEffect(() => {
    if (!key) return
    const ids = key.split(',')
    const loadAll = (): void => ids.forEach((id) => void load(id))
    loadAll()
    const offReconnect = onRealtimeReconnect(loadAll)
    const offEvents = onWsEvent((event) => {
      useVoiceChannelsStore.getState().handleWsEvent(event)
      if (event.type !== 'server:permissions:invalidate') return
      const serverId = (event.payload as { server_id?: string } | null)?.server_id
      if (serverId && ids.includes(serverId)) void load(serverId)
    })
    return () => {
      offReconnect()
      offEvents()
    }
  }, [key])
}
