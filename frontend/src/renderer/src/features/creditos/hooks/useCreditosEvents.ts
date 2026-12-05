import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useCreditosStore } from '../store/creditosStore'
import { usePresentesStore } from '../store/presentesStore'

/**
 * Saldo, "Recebido" e presente na hora: creditos:saldo, creditos:recarga e
 * creditos:presente chegam pela sala user:.
 */
export function useCreditosEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent((e) => {
      useCreditosStore.getState().handleWsEvent(e)
      usePresentesStore.getState().handleWsEvent(e)
    })
  }, [enabled])
}
