import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { usePalpitesStore } from '../store/palpitesStore'

/** palpite:update (sala call:<id>) e palpite:pontos (sala user:<id>) direto no store. */
export function usePalpiteEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent((e) => usePalpitesStore.getState().handleWsEvent(e))
  }, [enabled])
}
