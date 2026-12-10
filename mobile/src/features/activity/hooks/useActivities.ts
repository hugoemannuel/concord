import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useActivityStore } from '../store/activityStore'

/** Lê a atividade (jogo e música) desses ids, relê quando a conexão volta e segue os avisos ao vivo. */
export function useActivities(userIds: readonly string[]): void {
  const ids = userIds.filter(Boolean).join(',')
  useEffect(() => {
    if (!ids) return
    const load = (): void => void useActivityStore.getState().load(ids.split(','))
    load()
    // Com a conexão caída os avisos se perdem: ao voltar, relê.
    return onRealtimeReconnect(load)
  }, [ids])
  useEffect(() => onWsEvent((event) => useActivityStore.getState().applyWsEvent(event)), [])
}
