import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useApoioStore } from '../store/apoioStore'

/** Ranking ao vivo e "Recebido" na hora: os avisos chegam pelo WS. */
export function useApoioEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent((e) => useApoioStore.getState().handleWsEvent(e))
  }, [enabled])
}
