import { useEffect } from 'react'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { announceOpened } from '../store/palpitesAviso'
import { usePalpitesStore } from '../store/palpitesStore'

/**
 * Um evento do WS: primeiro o aviso do palpite que acabou de abrir na call
 * ("novo" é o que o store ainda não guardou), depois o store.
 */
export function onPalpiteEvent(e: WsEvent): void {
  announceOpened(e)
  usePalpitesStore.getState().handleWsEvent(e)
}

/** palpite:update (sala call:<id>) e palpite:pontos (sala user:<id>) direto no store. */
export function usePalpiteEvents(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    return onWsEvent(onPalpiteEvent)
  }, [enabled])
}
