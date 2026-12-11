import { useEffect } from 'react'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useApoioStore } from '../store/apoioStore'

/** Busca a campanha ao abrir e a cada reconexão; ranking ao vivo e "Recebido" na hora pelo WS. */
export function useApoioSync(): void {
  useEffect(() => {
    void useApoioStore.getState().load()
    return onRealtimeOpen(() => void useApoioStore.getState().load())
  }, [])
  useEffect(() => onWsEvent((e) => useApoioStore.getState().handleWsEvent(e)), [])
  useEffect(() => () => useApoioStore.getState().reset(), [])
}
