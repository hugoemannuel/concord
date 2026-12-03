import { useConnectionStore } from '../../../shared/store/connectionStore'
import { usePalpitesStore } from './palpitesStore'

/**
 * O WebSocket voltou depois de uma queda: os palpite:update e palpite:pontos
 * da queda se perderam. Relê a lista da call em que a pessoa está e o saldo
 * (só se já foi lido: a primeira leitura é a do painel). Mesmo molde do
 * useServerCallsLoad (fase 'open' do connectionStore). Devolve o "desligar".
 */
export function reloadOnReconnect(callId: () => string | null): () => void {
  return useConnectionStore.subscribe((state, prev) => {
    if (state.ws.phase !== 'open' || prev.ws.phase === 'open') return
    const id = callId()
    if (!id) return
    const store = usePalpitesStore.getState()
    void store.load(id)
    if (store.points) void store.loadPoints()
  })
}
