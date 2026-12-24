import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useServerLayoutStore } from '../store/serverLayoutStore'

/** A ordem e as pastas do trilho: lê ao abrir e ao reconectar, e segue as mudanças de outro aparelho. */
export function useServerLayoutLive(): void {
  useEffect(() => {
    const { hydrate, load, handleWsEvent } = useServerLayoutStore.getState()
    void hydrate()
    void load()
    const offEvents = onWsEvent(handleWsEvent)
    const offReconnect = onRealtimeReconnect(() => void load())
    return () => {
      offEvents()
      offReconnect()
    }
  }, [])
}
