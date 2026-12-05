import { useConnectionStore } from '../../../shared/store/connectionStore'
import { usePresentesStore } from './presentesStore'

/**
 * O WebSocket voltou depois de uma queda: um creditos:presente da queda
 * pode ter se perdido. Busca os presentes não vistos de novo (mesmo molde
 * do palpitesReconnect: a fase 'open' do connectionStore). Devolve o
 * "desligar".
 */
export function reloadGiftsOnReconnect(): () => void {
  return useConnectionStore.subscribe((state, prev) => {
    if (state.ws.phase !== 'open' || prev.ws.phase === 'open') return
    void usePresentesStore.getState().load()
  })
}
