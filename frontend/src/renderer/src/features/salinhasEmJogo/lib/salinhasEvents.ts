import { onWsEvent } from '../../../shared/api/ws'
import { useSalinhasStore } from '../store/salinhasStore'

/** salinhas:changed: uma partida mudou; só as telas já abertas se atualizam. */
export function startSalinhasEvents(): () => void {
  return onWsEvent((event) => {
    if (event.type !== 'salinhas:changed') return
    const id = (event.payload as { id?: string } | undefined)?.id
    if (id) useSalinhasStore.getState().changed(id)
  })
}
