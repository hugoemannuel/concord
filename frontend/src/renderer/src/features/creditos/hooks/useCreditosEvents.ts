import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useCreditosStore } from '../store/creditosStore'

/** Saldo e "Recebido" na hora: creditos:saldo e creditos:recarga chegam pela sala user:. */
export function useCreditosEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent((e) => useCreditosStore.getState().handleWsEvent(e))
  }, [enabled])
}
