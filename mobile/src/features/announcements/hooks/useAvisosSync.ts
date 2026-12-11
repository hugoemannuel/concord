import { useEffect } from 'react'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAvisosStore } from '../store/avisosStore'

/** Busca os avisos ao abrir e a cada reconexão; os enviados com o app aberto chegam pelo WS. */
export function useAvisosSync(): void {
  useEffect(() => {
    void useAvisosStore.getState().load()
    return onRealtimeOpen(() => void useAvisosStore.getState().load())
  }, [])
  useEffect(() => onWsEvent((e) => useAvisosStore.getState().handleWsEvent(e)), [])
  useEffect(() => () => useAvisosStore.getState().reset(), [])
}
